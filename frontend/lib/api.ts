// API client utilities
// 
// This frontend communicates with a backend API that uses OpenRouter for LLM processing
// and ElevenLabs for TTS. The backend handles all LLM interactions and returns
// structured responses with UI hints for the frontend to render.
//
// Authentication: Uses httpOnly cookies (credentials: 'include' required)

// Remove trailing slash from API_BASE_URL to prevent double slashes
const getApiBaseUrl = (): string => {
  const url = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  return url.replace(/\/+$/, ''); // Remove trailing slashes
};

const API_BASE_URL = getApiBaseUrl();

export async function apiRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: "include", // Required for httpOnly cookies
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || error.message || `HTTP error! status: ${response.status}`);
  }

  return response;
}

export async function login(email: string, password: string): Promise<{ success: boolean; user: any }> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include", // Required for httpOnly cookies
    body: JSON.stringify({ email, password }),
  });

  // Log response headers to debug cookie issues
  console.log("[Auth] Login response status:", response.status);
  console.log("[Auth] Login response headers:", {
    'set-cookie': response.headers.get('set-cookie'),
    'content-type': response.headers.get('content-type'),
  });

  if (!response.ok) {
    let errorMessage = `Login failed (${response.status})`;
    try {
      const error = await response.json();
      errorMessage = error.error || error.message || errorMessage;
    } catch (e) {
      const text = await response.text().catch(() => "");
      if (text) errorMessage = text;
    }
    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log("[Auth] Login response data:", data);
  return data;
}

export async function signup(
  email: string,
  password: string,
  firstName?: string,
  lastName?: string,
  phoneNumber?: string
): Promise<{ success: boolean; user: any }> {
  const response = await fetch(`${API_BASE_URL}/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include", // Required for httpOnly cookies
    body: JSON.stringify({ 
      email, 
      password,
      firstName,
      lastName,
      phoneNumber,
    }),
  });

  if (!response.ok) {
    let errorMessage = `Signup failed (${response.status})`;
    try {
      const error = await response.json();
      errorMessage = error.error || error.message || errorMessage;
    } catch (e) {
      const text = await response.text().catch(() => "");
      if (text) errorMessage = text;
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

export async function logout(): Promise<void> {
  await apiRequest("/auth/logout", {
    method: "POST",
  });
}

export async function sendChatMessage(
  conversationId: string | null,
  messageText: string,
  channel: "web" | "voice" = "web",
  voiceReply: boolean = false
): Promise<{
  conversationId: string;
  assistantText: string;
  state: string;
  uiHints: string[];
  audioUrl?: string;
}> {
  const response = await apiRequest("/chat/send", {
    method: "POST",
    body: JSON.stringify({
      conversationId,
      messageText,
      channel,
      voiceReply,
    }),
  });

  const data = await response.json();
  return {
    conversationId: data.conversationId,
    assistantText: data.assistantText,
    state: data.state,
    uiHints: data.uiHints || [],
    audioUrl: data.audioUrl,
  };
}

/**
 * Stream chat message using Server-Sent Events (SSE)
 * 
 * Expected SSE format from backend:
 * - `data: {"text": "chunk"}` - Streaming text chunks
 * - `data: {"final": true, "assistantText": "...", "conversationId": "...", "uiHints": [...], "audioUrl": "..."}` - Final response
 * - `data: [DONE]` - Stream complete
 * 
 * The backend should use OpenRouter streaming and return chunks as they arrive.
 */
export async function streamChatMessage(
  conversationId: string | null,
  messageText: string,
  channel: "web" | "voice" = "web",
  voiceReply: boolean = false,
  onChunk: (text: string) => void,
  onComplete: (data: any) => void
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({
      conversationId,
      messageText,
      channel,
      voiceReply,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "Unknown error");
    console.error("Streaming request failed:", response.status, errorText);
    throw new Error(`Streaming failed: ${response.status} - ${errorText}`);
  }

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();

  if (!reader) {
    throw new Error("No reader available");
  }

  let buffer = "";
  let finalData: any = null;
  let accumulatedText = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      
      if (done) {
        // Stream ended - process any remaining buffer and call onComplete
        if (buffer.trim()) {
          const lines = buffer.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") {
                break;
              }
              try {
                const parsed = JSON.parse(data);
                // Handle connected event - conversation ID is available immediately
                if (parsed.type === 'connected' && parsed.conversationId) {
                  // Call onComplete with conversationId so frontend can redirect
                  onComplete({ conversationId: parsed.conversationId });
                }
            if (parsed.text) {
              accumulatedText += parsed.text;
              onChunk(parsed.text);
            }
            if (parsed.final || parsed.type === 'complete') {
              // Merge all properties from parsed into finalData
              finalData = { ...finalData, ...parsed };
              // Explicitly ensure clinics, slots, toolCalls, and uiHints are captured
              if (parsed.clinics) {
                finalData.clinics = parsed.clinics;
              }
              if (parsed.slots) {
                finalData.slots = parsed.slots;
              }
              if (parsed.toolCalls) {
                finalData.toolCalls = parsed.toolCalls;
              }
              if (parsed.uiHints) {
                finalData.uiHints = parsed.uiHints;
              }
            }
              } catch (e) {
                // Ignore parse errors
              }
            }
          }
        }
        
        // Always call onComplete when stream ends, even if no finalData
        if (finalData) {
          onComplete(finalData);
        } else if (accumulatedText) {
          // If we have accumulated text but no finalData, create one
          onComplete({
            assistantText: accumulatedText,
            conversationId: conversationId,
            uiHints: [],
          });
        } else {
          // Fallback: call onComplete with empty data
          onComplete({
            assistantText: "",
            conversationId: conversationId,
            uiHints: [],
          });
        }
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6);
          if (data === "[DONE]") {
            if (finalData) {
              onComplete(finalData);
            } else if (accumulatedText) {
              onComplete({
                assistantText: accumulatedText,
                conversationId: conversationId,
                uiHints: [],
              });
            }
            return;
          }
          try {
            const parsed = JSON.parse(data);
            // Handle connected event - conversation ID is available immediately
            if (parsed.type === 'connected' && parsed.conversationId) {
              // Call onComplete with conversationId so frontend can redirect
              onComplete({ conversationId: parsed.conversationId });
            }
            if (parsed.text) {
              accumulatedText += parsed.text;
              onChunk(parsed.text);
            }
            if (parsed.final || parsed.type === 'complete') {
              // Merge all properties from parsed into finalData
              finalData = { ...finalData, ...parsed };
              // Explicitly ensure clinics, slots, toolCalls, and uiHints are captured
              if (parsed.clinics) {
                finalData.clinics = parsed.clinics;
              }
              if (parsed.slots) {
                finalData.slots = parsed.slots;
              }
              if (parsed.toolCalls) {
                finalData.toolCalls = parsed.toolCalls;
              }
              if (parsed.uiHints) {
                finalData.uiHints = parsed.uiHints;
              }
            }
          } catch (e) {
            // Ignore parse errors
          }
        }
      }
    }
  } catch (error) {
    console.error("Streaming error:", error);
    // Even on error, try to call onComplete with what we have
    if (finalData) {
      onComplete(finalData);
    } else if (accumulatedText) {
      onComplete({
        assistantText: accumulatedText,
        conversationId: conversationId,
        uiHints: [],
      });
    }
    throw error;
  }
}

export async function getAppointments(): Promise<any[]> {
  const response = await apiRequest("/appointments");
  const data = await response.json();
  return data.appointments || [];
}

export async function checkAppointmentAvailability(
  clinicId: string,
  slot: { startTime: string; endTime: string }
): Promise<{ available: boolean; message: string; alternativeSlots?: any[] }> {
  const response = await apiRequest("/appointments/check-availability", {
    method: "POST",
    body: JSON.stringify({
      clinicId,
      slot,
    }),
  });
  const data = await response.json();
  return data;
}

export async function createAppointment(
  clinicId: string,
  slot: { startTime: string; endTime: string },
  reasonSummary?: string
): Promise<any> {
  const response = await apiRequest("/appointments", {
    method: "POST",
    body: JSON.stringify({
      clinicId,
      slot,
      reasonSummary: reasonSummary || "General health consultation",
    }),
  });
  const data = await response.json();
  if (!data.success && !data.available) {
    // Return the error with alternative slots
    return data;
  }
  return data.appointment || data;
}

export async function getUserProfile(): Promise<any> {
  const response = await apiRequest("/profile");
  const data = await response.json();
  return data.profile;
}

export async function getCurrentUser(): Promise<any> {
  const response = await apiRequest("/auth/me");
  const data = await response.json();
  return data.user;
}

export async function updateUserProfile(profile: any): Promise<any> {
  const response = await apiRequest("/profile", {
    method: "PUT",
    body: JSON.stringify(profile),
  });
  const data = await response.json();
  return data.profile;
}

export async function getMemorySummary(): Promise<string | null> {
  const response = await apiRequest("/profile/memory");
  const data = await response.json();
  return data.memorySummary || null;
}

export async function getNearbyClinics(
  lat: number,
  lng: number,
  radius: number = 5000
): Promise<any[]> {
  const response = await apiRequest(
    `/clinics/nearby?lat=${lat}&lng=${lng}&radius=${radius}`
  );
  const data = await response.json();
  return data.clinics || [];
}

export async function getClinicSlots(
  clinicId: string,
  from: string,
  to: string
): Promise<any[]> {
  const response = await apiRequest(
    `/mock/clinics/${clinicId}/slots?from=${from}&to=${to}`
  );
  const data = await response.json();
  return data.slots || [];
}

export async function generateTTS(text: string, voiceId: string = "default"): Promise<string> {
  const response = await apiRequest("/voice/tts", {
    method: "POST",
    body: JSON.stringify({ text, voiceId }),
  });
  const data = await response.json();
  return data.audioUrl;
}

export async function getConversationMessages(conversationId: string): Promise<any[]> {
  const response = await apiRequest(`/chat/${conversationId}/messages`);
  const data = await response.json();
  return data.messages || [];
}

export async function getConversation(conversationId: string): Promise<any> {
  const response = await apiRequest(`/chat/${conversationId}`);
  const data = await response.json();
  return data.conversation;
}

export async function getAllConversations(): Promise<any[]> {
  const response = await apiRequest("/chat");
  const data = await response.json();
  return data.conversations || [];
}

export async function createConversation(channel: "web" | "voice" = "web"): Promise<any> {
  const response = await apiRequest("/chat", {
    method: "POST",
    body: JSON.stringify({ channel }),
  });
  const data = await response.json();
  return data.conversation;
}