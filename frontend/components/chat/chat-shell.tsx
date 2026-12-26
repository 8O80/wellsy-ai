"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { MessageList } from "./message-list";
import { ChatInput } from "./chat-input";
import { VoiceToggle } from "./voice-toggle";
import { PhoneCallButton } from "./phone-call-button";
import { SafetyBanner } from "./safety-banner";
import { ActionChips } from "./action-chips";
import { TypingIndicator } from "./typing-indicator";
import { ClinicList } from "@/components/booking/clinic-list";
import { SlotPicker } from "@/components/booking/slot-picker";
import { DateSelector } from "@/components/booking/date-selector";
import { TimeSelector } from "@/components/booking/time-selector";
import { PainScale } from "./pain-scale";
import { ConfirmAppointmentModal } from "@/components/booking/confirm-appointment-modal";
import { Button } from "@/components/ui/button";
import { streamChatMessage, sendChatMessage, createAppointment, checkAppointmentAvailability, getConversationMessages } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { Message, Clinic, TimeSlot } from "@/types";

interface ChatShellProps {
  initialConversationId?: string | null;
  userName?: string;
}

export function ChatShell({ initialConversationId, userName = "there" }: ChatShellProps) {
  const [conversationId, setConversationId] = useState<string | null>(
    initialConversationId || null
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [uiHints, setUiHints] = useState<string[]>([]);
  const [uiHintData, setUiHintData] = useState<any>({});
  const [voiceMode, setVoiceMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const [selectedClinic, setSelectedClinic] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [alternativeSlots, setAlternativeSlots] = useState<any[]>([]);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [showDateTimePicker, setShowDateTimePicker] = useState(false);
  const [chatClosed, setChatClosed] = useState(false);
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageAddedRef = useRef<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Cleanup audio when voice mode is turned off
  useEffect(() => {
    if (!voiceMode && !isCallActive) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setIsSpeaking(false);
      setIsListening(false);
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    }
  }, [voiceMode, isCallActive]);

  // Initialize speech recognition for voice call
  useEffect(() => {
    if (typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
        console.log("🎤 Started listening for user input");
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript;
        console.log("🎤 User said:", transcript);
        setIsListening(false);
        // Auto-send the transcribed text with voice enabled
        if (transcript.trim()) {
          handleSendMessage(transcript.trim(), true);
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
        if (event.error === "not-allowed") {
          toast({
            title: "Microphone Permission Denied",
            description: "Please allow microphone access to use voice call.",
            variant: "destructive",
          });
        } else if (event.error !== "no-speech") {
          console.error("Speech recognition error:", event.error);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        // If call is still active and we're not speaking, restart listening
        if (isCallActive && !isSpeaking && !loading) {
          setTimeout(() => {
            if (isCallActive && !isSpeaking && !loading) {
              try {
                recognition.start();
              } catch (e) {
                // Ignore if already started
              }
            }
          }, 1000);
        }
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [isCallActive, isSpeaking, loading, toast]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingText]);

  // Load messages when conversationId is provided
  useEffect(() => {
    const loadMessages = async () => {
      if (conversationId && messages.length === 0) {
        try {
          const loadedMessages = await getConversationMessages(conversationId);
          const formattedMessages: Message[] = loadedMessages.map((msg: any) => ({
            id: msg.id,
            role: msg.role,
            content: msg.content,
            timestamp: new Date(msg.timestamp),
            audioUrl: msg.audioUrl,
          }));
          setMessages(formattedMessages);
        } catch (error) {
          console.error("Error loading messages:", error);
          // Don't show error toast here - let the page handle it
        }
      }
    };
    loadMessages();
  }, [conversationId]);

  const handleSendMessage = async (text: string, forceVoice: boolean = false) => {
    if (!text.trim() || loading || chatClosed) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);
    setStreamingText("");
    
    // Determine if we should use voice - forceVoice overrides everything (for call button)
    const shouldUseVoice = forceVoice || isCallActive || voiceMode || (text === "Hello" && !conversationId);
    
    if (shouldUseVoice) {
      setIsGeneratingAudio(true);
      console.log("📞 Voice mode ON - will generate audio for response (forceVoice:", forceVoice, ")");
    }
    
    console.log("Sending message:", text, "ConversationId:", conversationId, "VoiceMode:", voiceMode, "ShouldUseVoice:", shouldUseVoice, "ForceVoice:", forceVoice);

    try {
      let accumulatedStreamingText = "";
      messageAddedRef.current = false;
      
      // Try streaming first, fallback to regular send if streaming fails
      let useRegularSend = false;
      let hasRedirected = false;
      
      try {
        // Always use voice if forceVoice is true, or for call or if voice mode is enabled
        const shouldUseVoiceForCall = forceVoice || isCallActive || voiceMode || (text === "Hello" && !conversationId);
        console.log("🚀 Calling streamChatMessage with voiceReply:", shouldUseVoiceForCall, "(forceVoice:", forceVoice, ")");
        await streamChatMessage(
          conversationId,
          text,
          "web",
          shouldUseVoiceForCall,
          (chunk) => {
            accumulatedStreamingText += chunk;
            setStreamingText(accumulatedStreamingText);
          },
          (finalData) => {
            // Handle immediate redirect when conversation is created (from "connected" event)
            if (finalData?.conversationId && !conversationId && window.location.pathname === "/chat/new" && !hasRedirected) {
              hasRedirected = true;
              window.location.href = `/chat/${finalData.conversationId}`;
              return; // Exit early to prevent further processing
            }
            
            // Use finalData.assistantText if available, otherwise use accumulated streaming text
            const finalText = finalData?.assistantText || accumulatedStreamingText || "";
            
            // Always add message if there's any content and we haven't added it yet
            if (!messageAddedRef.current && (finalText.trim() || accumulatedStreamingText.trim())) {
              const messageContent = finalText.trim() || accumulatedStreamingText.trim();
              
              const assistantMessage: Message = {
                id: `assistant-${Date.now()}-${Math.random()}`,
                role: "assistant",
                content: messageContent,
                timestamp: new Date(),
                audioUrl: finalData?.audioUrl,
              };

              // Use functional update to ensure we have the latest state
              setMessages((prev) => {
                // Prevent duplicate messages by checking the last message
                const lastMessage = prev[prev.length - 1];
                if (lastMessage && lastMessage.role === "assistant" && Math.abs(lastMessage.timestamp.getTime() - assistantMessage.timestamp.getTime()) < 1000) {
                  // If last message was added within 1 second, it might be a duplicate
                  return prev;
                }
                messageAddedRef.current = true;
                return [...prev, assistantMessage];
              });
            }
            
            // Update conversation ID
            if (finalData?.conversationId) {
              setConversationId(finalData.conversationId);
              // Save to localStorage for persistence
              localStorage.setItem("conversationId", finalData.conversationId);
              // Redirect to /chat/[id] if we're on /chat/new
              if (window.location.pathname === "/chat/new") {
                window.location.href = `/chat/${finalData.conversationId}`;
              }
            }
            
            // Check if chat should be closed (appointment confirmed)
            if (finalData?.chatClosed || finalData?.state === 'CONFIRMED') {
              console.log("ChatShell: Appointment confirmed - closing chat");
              setChatClosed(true);
            }
            
            // Update UI hints
            if (finalData?.uiHints) {
              console.log("ChatShell: UI Hints received:", finalData.uiHints);
              setUiHints(finalData.uiHints);
            }
            
            // Store any additional data from the response
            if (finalData?.clinics) {
              console.log("ChatShell: Clinics received from stream:", finalData.clinics);
              setUiHintData((prev: any) => ({ ...prev, clinics: finalData.clinics }));
              // Also ensure CLINIC_LIST hint is set if clinics are present
              if (finalData.clinics.length > 0 && !finalData.uiHints?.includes("CLINIC_LIST")) {
                setUiHints((prev: string[]) => {
                  if (!prev.includes("CLINIC_LIST")) {
                    return [...prev, "CLINIC_LIST"];
                  }
                  return prev;
                });
              }
            }
            if (finalData?.slots) {
              setUiHintData((prev: any) => ({ ...prev, slots: finalData.slots }));
            }
            
            // Also check toolCalls for clinic/slot data - use toolCalls if clinics is missing or empty
            if (finalData?.toolCalls) {
              console.log("ChatShell: Checking toolCalls for clinics, current clinics:", finalData.clinics);
              const clinicSearchCall = finalData.toolCalls.find((tc: any) => tc.name === 'search_clinics');
              if (clinicSearchCall?.result) {
                const hasClinics = Array.isArray(finalData.clinics) && finalData.clinics.length > 0;
                const hasToolCallsClinics = Array.isArray(clinicSearchCall.result) && clinicSearchCall.result.length > 0;
                
                // Use toolCalls if clinics is missing or empty, or if toolCalls has data
                if (hasToolCallsClinics && !hasClinics) {
                  console.log("ChatShell: Using clinics from toolCalls (clinics missing/empty):", clinicSearchCall.result);
                  setUiHintData((prev: any) => ({ ...prev, clinics: clinicSearchCall.result }));
                  // Ensure CLINIC_LIST hint is set
                  setUiHints((prev: string[]) => {
                    if (!prev.includes("CLINIC_LIST")) {
                      return [...prev, "CLINIC_LIST"];
                    }
                    return prev;
                  });
                } else if (hasClinics) {
                  console.log("ChatShell: Already have clinics, not using toolCalls");
                }
              }
              
              const availabilityCall = finalData.toolCalls.find((tc: any) => tc.name === 'get_availability');
              if (availabilityCall?.result && !finalData.slots) {
                setUiHintData((prev: any) => ({ ...prev, slots: availabilityCall.result }));
              }
            }

            // Clear streaming text after message is added
            setStreamingText("");
            accumulatedStreamingText = "";

            // Play audio if voice mode is on, call is active, or if we got audio
            setIsGeneratingAudio(false);
            if (isCallActive || voiceMode || finalData?.audioUrl) {
              if (finalData?.audioUrl) {
                console.log("🎵 Playing audio from ElevenLabs:", finalData.audioUrl.substring(0, 50) + "...");
                const audio = new Audio(finalData.audioUrl);
                audioRef.current = audio;
                setIsSpeaking(true);
                
                audio.onended = () => {
                  console.log("✅ Audio playback finished");
                  setIsSpeaking(false);
                  audioRef.current = null;
                  // After AI finishes speaking, start listening for user input if call is active
                  if (isCallActive && !loading && recognitionRef.current) {
                    setTimeout(() => {
                      if (isCallActive && !isSpeaking && !loading && recognitionRef.current) {
                        try {
                          console.log("🎤 Starting to listen for user response...");
                          recognitionRef.current.start();
                        } catch (e) {
                          console.log("Recognition already started or error:", e);
                        }
                      }
                    }, 500);
                  }
                };
                
                audio.onerror = (err) => {
                  console.error("❌ Audio playback error:", err);
                  setIsSpeaking(false);
                  audioRef.current = null;
                };
                
                audio.play().then(() => {
                  console.log("▶️ Audio started playing");
                }).catch((err) => {
                  console.error("❌ Audio play() failed:", err);
                  setIsSpeaking(false);
                  audioRef.current = null;
                });
              } else {
                console.warn("⚠️ Voice mode is on but no audioUrl received");
              }
            }
          }
        );
      } catch (streamError: any) {
        // If streaming endpoint doesn't exist or fails, use regular send
        console.log("Streaming failed, using regular send endpoint:", streamError.message);
        useRegularSend = true;
      }
      
      // Fallback to regular /chat/send if streaming failed
      if (useRegularSend) {
        try {
          console.log("Using /chat/send endpoint...");
          // Always use voice if forceVoice is true, or for call or if voice mode is enabled
          const shouldUseVoiceForCall = forceVoice || isCallActive || voiceMode || (text === "Hello" && !conversationId);
          console.log("🚀 Calling sendChatMessage with voiceReply:", shouldUseVoiceForCall);
          const response = await sendChatMessage(conversationId, text, "web", shouldUseVoiceForCall);
          
          const assistantMessage: Message = {
            id: `assistant-${Date.now()}-${Math.random()}`,
            role: "assistant",
            content: response.assistantText || "",
            timestamp: new Date(),
            audioUrl: response.audioUrl,
          };

          setMessages((prev) => [...prev, assistantMessage]);
          
          if (response.conversationId) {
            setConversationId(response.conversationId);
            // Save to localStorage for persistence
            localStorage.setItem("conversationId", response.conversationId);
            // Redirect to /chat/[id] if we're on /chat/new
            if (window.location.pathname === "/chat/new") {
              window.location.href = `/chat/${response.conversationId}`;
            }
          }
          
          if (response.uiHints) {
            setUiHints(response.uiHints);
          }
          
          // Store any additional data (if present in response)
          const responseAny = response as any;
          if (responseAny.clinics) {
            console.log("ChatShell: Clinics received from send:", responseAny.clinics);
            setUiHintData((prev: any) => ({ ...prev, clinics: responseAny.clinics }));
          }
          if (responseAny.slots) {
            setUiHintData((prev: any) => ({ ...prev, slots: responseAny.slots }));
          }
          
          // Play audio if voice mode is on, call is active, or if we got audio
          setIsGeneratingAudio(false);
          if (isCallActive || voiceMode || response.audioUrl) {
            if (response.audioUrl) {
              console.log("🎵 Playing audio from ElevenLabs:", response.audioUrl.substring(0, 50) + "...");
              const audio = new Audio(response.audioUrl);
              audioRef.current = audio;
              setIsSpeaking(true);
              
              audio.onended = () => {
                console.log("✅ Audio playback finished");
                setIsSpeaking(false);
                audioRef.current = null;
              };
              
              audio.onerror = (err) => {
                console.error("❌ Audio playback error:", err);
                setIsSpeaking(false);
                audioRef.current = null;
              };
              
              audio.play().then(() => {
                console.log("▶️ Audio started playing");
              }).catch((err) => {
                console.error("❌ Audio play() failed:", err);
                setIsSpeaking(false);
                audioRef.current = null;
              });
            } else {
              console.warn("⚠️ Voice mode is on but no audioUrl received");
            }
          }
        } catch (error: any) {
          console.error("Error sending message:", error);
          toast({
            title: "Error",
            description: error.message || "Failed to send message. Please check your connection and try again.",
            variant: "destructive",
          });
        }
      }
    } catch (error: any) {
      // This catch handles any unexpected errors in the outer try block
      console.error("Unexpected error:", error);
      toast({
        title: "Error",
        description: error.message || "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setIsGeneratingAudio(false);
      // Only clear streaming text if message was added
      if (messageAddedRef.current) {
        setStreamingText("");
      }
    }
  };

  const handleActionClick = (action: string) => {
    handleSendMessage(action);
  };

  const handleStartCall = () => {
    // Enable voice mode and mark call as active FIRST
    setVoiceMode(true);
    setIsCallActive(true);
    
    // CRITICAL: Pass forceVoice=true directly because React state updates are async
    // When handleSendMessage runs, voiceMode might still be false
    // So we pass true directly to ensure voice is always enabled for the call
    handleSendMessage("Hello", true);
  };

  const handleSendMessageWithVoice = async (text: string, forceVoice: boolean = false) => {
    if (!text.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);
    setStreamingText("");
    
    // Determine if we should use voice - forceVoice overrides everything
    const shouldUseVoice = forceVoice || isCallActive || voiceMode || (text === "Hello" && !conversationId);
    
    if (shouldUseVoice) {
      setIsGeneratingAudio(true);
      console.log("📞 Voice mode ON - will generate audio for response (forced:", forceVoice, ")");
    }
    
    console.log("Sending message:", text, "ConversationId:", conversationId, "VoiceMode:", voiceMode, "ShouldUseVoice:", shouldUseVoice, "ForceVoice:", forceVoice);

    try {
      let accumulatedStreamingText = "";
      messageAddedRef.current = false;
      
      // Try streaming first, fallback to regular send if streaming fails
      let useRegularSend = false;
      let hasRedirected = false;
      
      try {
        // Always use voice for call or if voice mode is enabled
        const shouldUseVoiceForCall = forceVoice || isCallActive || voiceMode || (text === "Hello" && !conversationId);
        await streamChatMessage(
          conversationId,
          text,
          "web",
          shouldUseVoiceForCall,
          (chunk) => {
            accumulatedStreamingText += chunk;
            setStreamingText(accumulatedStreamingText);
          },
          (finalData) => {
            // Handle immediate redirect when conversation is created (from "connected" event)
            if (finalData?.conversationId && !conversationId && window.location.pathname === "/chat/new" && !hasRedirected) {
              hasRedirected = true;
              window.location.href = `/chat/${finalData.conversationId}`;
              return; // Exit early to prevent further processing
            }
            
            // Use finalData.assistantText if available, otherwise use accumulated streaming text
            const finalText = finalData?.assistantText || accumulatedStreamingText || "";
            
            // Always add message if there's any content and we haven't added it yet
            if (!messageAddedRef.current && (finalText.trim() || accumulatedStreamingText.trim())) {
              const messageContent = finalText.trim() || accumulatedStreamingText.trim();
              
              const assistantMessage: Message = {
                id: `assistant-${Date.now()}-${Math.random()}`,
                role: "assistant",
                content: messageContent,
                timestamp: new Date(),
                audioUrl: finalData?.audioUrl,
              };

              // Use functional update to ensure we have the latest state
              setMessages((prev) => {
                // Prevent duplicate messages by checking the last message
                const lastMessage = prev[prev.length - 1];
                if (lastMessage && lastMessage.role === "assistant" && Math.abs(lastMessage.timestamp.getTime() - assistantMessage.timestamp.getTime()) < 1000) {
                  // If last message was added within 1 second, it might be a duplicate
                  return prev;
                }
                messageAddedRef.current = true;
                return [...prev, assistantMessage];
              });
            }
            
            // Update conversation ID
            if (finalData?.conversationId) {
              setConversationId(finalData.conversationId);
              // Save to localStorage for persistence
              localStorage.setItem("conversationId", finalData.conversationId);
              // Redirect to /chat/[id] if we're on /chat/new
              if (window.location.pathname === "/chat/new") {
                window.location.href = `/chat/${finalData.conversationId}`;
              }
            }
            
            // Check if chat should be closed (appointment confirmed)
            if (finalData?.chatClosed || finalData?.state === 'CONFIRMED') {
              console.log("ChatShell: Appointment confirmed - closing chat");
              setChatClosed(true);
            }
            
            // Update UI hints
            if (finalData?.uiHints) {
              console.log("ChatShell: UI Hints received:", finalData.uiHints);
              setUiHints(finalData.uiHints);
            }
            
            // Store any additional data from the response
            if (finalData?.clinics) {
              console.log("ChatShell: Clinics received from stream:", finalData.clinics);
              setUiHintData((prev: any) => ({ ...prev, clinics: finalData.clinics }));
              // Also ensure CLINIC_LIST hint is set if clinics are present
              if (finalData.clinics.length > 0 && !finalData.uiHints?.includes("CLINIC_LIST")) {
                setUiHints((prev: string[]) => {
                  if (!prev.includes("CLINIC_LIST")) {
                    return [...prev, "CLINIC_LIST"];
                  }
                  return prev;
                });
              }
            }
            if (finalData?.slots) {
              setUiHintData((prev: any) => ({ ...prev, slots: finalData.slots }));
            }
            
            // Also check toolCalls for clinic/slot data if not already in finalData.clinics
            // Check if clinics is missing, empty array, or if we should prefer toolCalls data
            if (finalData?.toolCalls) {
              const clinicSearchCall = finalData.toolCalls.find((tc: any) => tc.name === 'search_clinics');
              if (clinicSearchCall?.result && Array.isArray(clinicSearchCall.result) && clinicSearchCall.result.length > 0) {
                // Use toolCalls result if clinics is missing, empty, or if toolCalls has more data
                const shouldUseToolCalls = !finalData.clinics || 
                                          (Array.isArray(finalData.clinics) && finalData.clinics.length === 0) ||
                                          (Array.isArray(clinicSearchCall.result) && clinicSearchCall.result.length > (finalData.clinics?.length || 0));
                
                if (shouldUseToolCalls) {
                  console.log("ChatShell: Using clinics from toolCalls:", clinicSearchCall.result);
                  setUiHintData((prev: any) => ({ ...prev, clinics: clinicSearchCall.result }));
                  // Ensure CLINIC_LIST hint is set
                  setUiHints((prev: string[]) => {
                    if (!prev.includes("CLINIC_LIST")) {
                      return [...prev, "CLINIC_LIST"];
                    }
                    return prev;
                  });
                }
              }
              
              const availabilityCall = finalData.toolCalls.find((tc: any) => tc.name === 'get_availability');
              if (availabilityCall?.result && !finalData.slots) {
                setUiHintData((prev: any) => ({ ...prev, slots: availabilityCall.result }));
              }
            }

            // Clear streaming text after message is added
            setStreamingText("");
            accumulatedStreamingText = "";

            // Play audio if voice mode is on, call is active, or if we got audio
            setIsGeneratingAudio(false);
            if (forceVoice || isCallActive || voiceMode || finalData?.audioUrl) {
              if (finalData?.audioUrl) {
                console.log("🎵 Playing audio from ElevenLabs:", finalData.audioUrl.substring(0, 50) + "...");
                const audio = new Audio(finalData.audioUrl);
                audioRef.current = audio;
                setIsSpeaking(true);
                
                audio.onended = () => {
                  console.log("✅ Audio playback finished");
                  setIsSpeaking(false);
                  audioRef.current = null;
                  // After AI finishes speaking, start listening for user input if call is active
                  if (isCallActive && !loading && recognitionRef.current) {
                    setTimeout(() => {
                      if (isCallActive && !isSpeaking && !loading && recognitionRef.current) {
                        try {
                          console.log("🎤 Starting to listen for user response...");
                          recognitionRef.current.start();
                        } catch (e) {
                          console.log("Recognition already started or error:", e);
                        }
                      }
                    }, 500);
                  }
                };
                
                audio.onerror = (err) => {
                  console.error("❌ Audio playback error:", err);
                  setIsSpeaking(false);
                  audioRef.current = null;
                };
                
                audio.play().then(() => {
                  console.log("▶️ Audio started playing");
                }).catch((err) => {
                  console.error("❌ Audio play() failed:", err);
                  setIsSpeaking(false);
                  audioRef.current = null;
                });
              } else {
                console.warn("⚠️ Voice mode is on but no audioUrl received");
              }
            }
          }
        );
      } catch (streamError: any) {
        // If streaming endpoint doesn't exist or fails, use regular send
        console.log("Streaming failed, using regular send endpoint:", streamError.message);
        useRegularSend = true;
      }
      
      // Fallback to regular /chat/send if streaming failed
      if (useRegularSend) {
        try {
          console.log("Using /chat/send endpoint...");
          // Always use voice for call or if voice mode is enabled
          const shouldUseVoiceForCall = forceVoice || isCallActive || voiceMode || (text === "Hello" && !conversationId);
          const response = await sendChatMessage(conversationId, text, "web", shouldUseVoiceForCall);
          
          const assistantMessage: Message = {
            id: `assistant-${Date.now()}-${Math.random()}`,
            role: "assistant",
            content: response.assistantText || "",
            timestamp: new Date(),
            audioUrl: response.audioUrl,
          };

          setMessages((prev) => [...prev, assistantMessage]);
          
          if (response.conversationId) {
            setConversationId(response.conversationId);
            // Save to localStorage for persistence
            localStorage.setItem("conversationId", response.conversationId);
            // Redirect to /chat/[id] if we're on /chat/new
            if (window.location.pathname === "/chat/new") {
              window.location.href = `/chat/${response.conversationId}`;
            }
          }
          
          if (response.uiHints) {
            setUiHints(response.uiHints);
          }
          
          // Store any additional data (if present in response)
          const responseAny = response as any;
          if (responseAny.clinics) {
            console.log("ChatShell: Clinics received from send:", responseAny.clinics);
            setUiHintData((prev: any) => ({ ...prev, clinics: responseAny.clinics }));
          }
          if (responseAny.slots) {
            setUiHintData((prev: any) => ({ ...prev, slots: responseAny.slots }));
          }
          
          // Play audio if voice mode is on, call is active, or if we got audio
          setIsGeneratingAudio(false);
          if (forceVoice || isCallActive || voiceMode || response.audioUrl) {
            if (response.audioUrl) {
              console.log("🎵 Playing audio from ElevenLabs:", response.audioUrl.substring(0, 50) + "...");
              const audio = new Audio(response.audioUrl);
              audioRef.current = audio;
              setIsSpeaking(true);
              
              audio.onended = () => {
                console.log("✅ Audio playback finished");
                setIsSpeaking(false);
                audioRef.current = null;
              };
              
              audio.onerror = (err) => {
                console.error("❌ Audio playback error:", err);
                setIsSpeaking(false);
                audioRef.current = null;
              };
              
              audio.play().then(() => {
                console.log("▶️ Audio started playing");
              }).catch((err) => {
                console.error("❌ Audio play() failed:", err);
                setIsSpeaking(false);
                audioRef.current = null;
              });
            } else {
              console.warn("⚠️ Voice mode is on but no audioUrl received");
            }
          }
        } catch (error: any) {
          console.error("Error sending message:", error);
          toast({
            title: "Error",
            description: error.message || "Failed to send message. Please check your connection and try again.",
            variant: "destructive",
          });
        }
      }
    } catch (error: any) {
      // This catch handles any unexpected errors in the outer try block
      console.error("Unexpected error:", error);
      toast({
        title: "Error",
        description: error.message || "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setIsGeneratingAudio(false);
      // Only clear streaming text if message was added
      if (messageAddedRef.current) {
        setStreamingText("");
      }
    }
  };

  const handleClinicSelect = (clinicId: string) => {
    setSelectedClinic(clinicId);
    setShowDateTimePicker(true);
    setSelectedDate(null);
    setSelectedTime(null);
    setAlternativeSlots([]);
    handleSendMessage(`Select clinic ${clinicId}`);
  };

  const handleSlotSelect = (date: string, time: string) => {
    setSelectedDate(date);
    setSelectedTime(time);
    setShowConfirmModal(true);
  };

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setSelectedTime(null); // Reset time when date changes
    setAlternativeSlots([]);
  };

  const handleTimeChange = async (time: string) => {
    if (!selectedClinic || !selectedDate) return;
    
    setSelectedTime(time);
    setCheckingAvailability(true);
    setAlternativeSlots([]);

    try {
      // Convert date and time to ISO format
      const startTime = new Date(`${selectedDate}T${time}`);
      const endTime = new Date(startTime.getTime() + 30 * 60 * 1000); // 30 minutes

      const availability = await checkAppointmentAvailability(selectedClinic, {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      });

      if (availability.available) {
        // Time slot is available - show confirmation modal
        setShowConfirmModal(true);
      } else {
        // Time slot is not available - show alternative slots
        setAlternativeSlots(availability.alternativeSlots || []);
        toast({
          title: "Time Slot Unavailable",
          description: availability.message || "This time slot is not available. Please select an alternative time.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to check availability",
        variant: "destructive",
      });
    } finally {
      setCheckingAvailability(false);
    }
  };

  const handlePainScaleSelect = (level: number) => {
    handleSendMessage(`${level} out of 10`);
  };

  const handleConfirmAppointment = async () => {
    if (!selectedClinic || !selectedDate || !selectedTime) return;

    setConfirming(true);
    try {
      // Convert date and time to ISO format
      const startTime = new Date(`${selectedDate}T${selectedTime}`);
      const endTime = new Date(startTime.getTime() + 30 * 60 * 1000); // 30 minutes

      const result = await createAppointment(selectedClinic, {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      });

      // Check if appointment was created or if alternatives were returned
      if (result && !result.available && result.alternativeSlots) {
        setAlternativeSlots(result.alternativeSlots);
        setShowConfirmModal(false);
        toast({
          title: "Time Slot Unavailable",
          description: result.message || "This time slot is not available. Please select an alternative time.",
          variant: "destructive",
        });
        return;
      }
      
      toast({
        title: "Appointment Confirmed",
        description: "Your appointment has been successfully booked.",
      });
      setShowConfirmModal(false);
      setSelectedClinic(null);
      setSelectedDate(null);
      setSelectedTime(null);
      setShowDateTimePicker(false);
      setAlternativeSlots([]);
      setUiHints([]);
      setUiHintData({});
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to confirm appointment",
        variant: "destructive",
      });
    } finally {
      setConfirming(false);
    }
  };

  const handleAlternativeSlotSelect = async (slot: any) => {
    if (!selectedClinic) return;

    setConfirming(true);
    try {
      const result = await createAppointment(selectedClinic, {
        startTime: slot.startTime,
        endTime: slot.endTime,
      });

      if (result && !result.available && result.alternativeSlots) {
        setAlternativeSlots(result.alternativeSlots);
        toast({
          title: "Time Slot Unavailable",
          description: result.message || "This time slot is not available. Please select another alternative.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Appointment Confirmed",
        description: "Your appointment has been successfully booked.",
      });
      setSelectedClinic(null);
      setSelectedDate(null);
      setSelectedTime(null);
      setShowDateTimePicker(false);
      setAlternativeSlots([]);
      setUiHints([]);
      setUiHintData({});
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to confirm appointment",
        variant: "destructive",
      });
    } finally {
      setConfirming(false);
    }
  };

  const renderUIHints = () => {
    const hasClinicList = uiHints.includes("CLINIC_LIST");
    const hasSlotPicker = uiHints.includes("SLOT_PICKER");
    // Also show clinics if they exist in uiHintData, even without explicit hint (fallback)
    const hasClinicsData = uiHintData.clinics && uiHintData.clinics.length > 0;

    return (
      <div className="space-y-4 mb-4">
        {(hasClinicList || hasClinicsData) && uiHintData.clinics && uiHintData.clinics.length > 0 && (
          <ClinicList
            clinics={uiHintData.clinics}
            onSelect={handleClinicSelect}
          />
        )}
        {hasSlotPicker && uiHintData.slots && (
          <SlotPicker
            slots={uiHintData.slots}
            onSelect={handleSlotSelect}
          />
        )}
        {showDateTimePicker && selectedClinic && (
          <div className="bg-card border rounded-2xl p-4 space-y-4">
            <h3 className="text-lg font-semibold">Select Date and Time</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DateSelector
                value={selectedDate}
                onChange={handleDateChange}
              />
              <TimeSelector
                value={selectedTime}
                onChange={handleTimeChange}
                date={selectedDate}
                disabled={checkingAvailability}
              />
            </div>
            {checkingAvailability && (
              <p className="text-sm text-muted-foreground">Checking availability...</p>
            )}
            {alternativeSlots.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium text-destructive">
                  This time slot is not available. Nearby available times:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {alternativeSlots.slice(0, 4).map((slot, index) => (
                    <Button
                      key={index}
                      onClick={() => handleAlternativeSlotSelect(slot)}
                      variant="outline"
                      className="p-2 text-sm"
                      disabled={confirming}
                    >
                      {slot.dayName}, {slot.timeString}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Show messages area only if there are messages or loading
  const hasContent = messages.length > 0 || loading || streamingText;
  const hasClinics = uiHintData.clinics && uiHintData.clinics.length > 0;

  return (
    <div className="flex flex-col h-full flex-1">
      {/* Split View: Chat on Left, Log on Right */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side - Chat Messages */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Greeting Text - Shown when no messages */}
          {!hasContent && (
            <div className="flex-1 flex items-start px-4 sm:px-6 md:px-8 lg:px-12 pt-6 sm:pt-8 md:pt-12">
              <div className="text-left max-w-2xl">
                <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-black dark:text-white mb-2 sm:mb-3 leading-tight" style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
                  Hey, {userName}
                </h1>
                <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-black dark:text-white leading-tight" style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
                  How Can I Help You?
                </h2>
              </div>
            </div>
          )}

          {/* Messages Area - Shown when there are messages */}
          {hasContent && (
            <>
              <SafetyBanner uiHints={uiHints} />
              
              <div className="flex-1 overflow-hidden flex flex-col">
                <div className="flex-1 overflow-y-auto px-3 sm:px-4 md:px-6 lg:px-8 py-2 sm:py-4 hide-scrollbar">
                  <div className="max-w-3xl mx-auto w-full">
                    <MessageList 
                      messages={messages} 
                      uiHints={uiHints}
                      uiHintData={uiHintData}
                      onClinicSelect={handleClinicSelect}
                      onSlotSelect={handleSlotSelect}
                      onPainScaleSelect={handlePainScaleSelect}
                      isSpeaking={isSpeaking}
                      userName={userName}
                    />
                    {loading && streamingText && (
                      <>
                        <div className="flex gap-2 sm:gap-3 md:gap-4 w-full py-2 sm:py-3 md:py-4">
                          <div className="flex gap-2 sm:gap-3 md:gap-4 w-full">
                            {/* AI Avatar */}
                            <div className="flex-shrink-0">
                              <div className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 rounded-full bg-transparent flex items-center justify-center overflow-hidden">
                                <Image
                                  src="/logo.png"
                                  alt="Wellsy AI"
                                  width={36}
                                  height={36}
                                  className="rounded-full object-contain w-full h-full"
                                />
                              </div>
                            </div>
                            {/* Streaming Message */}
                            <div className="flex-1 min-w-0">
                              <div className="rounded-2xl sm:rounded-3xl px-3 py-2.5 sm:px-4 sm:py-3 md:px-5 md:py-3.5 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 shadow-sm sm:shadow-md">
                                <p className="text-sm sm:text-base md:text-[15px] leading-relaxed whitespace-pre-wrap break-words">{streamingText}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                        {/* Show UI hints during streaming if available */}
                        {/* Show clinics if they exist, even without explicit CLINIC_LIST hint */}
                        {uiHintData.clinics && uiHintData.clinics.length > 0 && (
                          <div className="mt-3 sm:mt-4 w-full">
                            <ClinicList
                              clinics={uiHintData.clinics}
                              onSelect={handleClinicSelect}
                            />
                          </div>
                        )}
                        {uiHints.includes("SLOT_PICKER") && uiHintData.slots && (
                          <div className="mt-3 sm:mt-4 w-full">
                            <SlotPicker
                              slots={uiHintData.slots}
                              onSelect={handleSlotSelect}
                            />
                          </div>
                        )}
                        {/* Pain scale is handled in MessageList component - only show after message is complete, not during streaming */}
                      </>
                    )}
                  </div>
                  {loading && !streamingText && <TypingIndicator />}
                  {voiceMode && isGeneratingAudio && !loading && (
                    <div className="mb-4 flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-200 dark:border-blue-800">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                      <span className="text-sm text-blue-600 dark:text-blue-400 font-medium">Generating audio...</span>
                    </div>
                  )}
                  {isCallActive && isListening && (
                    <div className="mb-4 flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-900/20 rounded-2xl border border-red-200 dark:border-red-800">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                      <span className="text-sm text-red-600 dark:text-red-400 font-medium">🎤 Listening... Speak now</span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            </>
          )}

          {/* Input Area - Always visible at bottom */}
          <div className="px-3 sm:px-4 md:px-6 lg:px-8 pt-4 pb-4 sm:pb-6 md:pb-8 space-y-2 sm:space-y-3 bg-gradient-to-t from-white/90 via-white/70 to-transparent dark:from-black/90 dark:via-black/70 dark:to-transparent backdrop-blur-xl border-t border-gray-200/50 dark:border-gray-800/50">
            {chatClosed ? (
              <div className="max-w-3xl mx-auto">
                <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-2xl p-6 text-center">
                  <div className="text-4xl mb-3">✅</div>
                  <h3 className="text-xl font-bold text-green-800 dark:text-green-200 mb-2">
                    Your appointment has been booked!
                  </h3>
                  <p className="text-sm text-green-700 dark:text-green-300 mb-4">
                    This chat is now closed. To start a new conversation, please open a new chat.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {hasContent && (
                  <div className="max-w-3xl mx-auto">
                    <ActionChips
                      uiHints={uiHints}
                      onActionClick={handleActionClick}
                    />
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:gap-3 max-w-3xl mx-auto w-full">
                  <PhoneCallButton />
                  <ChatInput
                    onSend={handleSendMessage}
                    disabled={loading || chatClosed}
                    showMic={hasContent}
                  />
                </div>
              </>
            )}
          </div>
        </div>

      </div>

      <ConfirmAppointmentModal
        open={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={handleConfirmAppointment}
        clinicName={
          uiHintData.clinics?.find((c: Clinic) => c.id === selectedClinic)
            ?.name || "Selected Clinic"
        }
        date={selectedDate || ""}
        time={selectedTime || ""}
        loading={confirming}
      />
    </div>
  );
}
