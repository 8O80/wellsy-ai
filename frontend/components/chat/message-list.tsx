"use client";

import { MessageBubble } from "./message-bubble";
import type { Message, Clinic, TimeSlot } from "@/types";
import { ClinicList } from "@/components/booking/clinic-list";
import { SlotPicker } from "@/components/booking/slot-picker";
import { PainScale } from "./pain-scale";

interface MessageListProps {
  messages: Message[];
  uiHints?: string[];
  uiHintData?: {
    clinics?: Clinic[];
    slots?: TimeSlot[];
  };
  onClinicSelect?: (clinicId: string) => void;
  onSlotSelect?: (date: string, time: string) => void;
  onPainScaleSelect?: (level: number) => void;
  isSpeaking?: boolean;
  userName?: string;
}

export function MessageList({ 
  messages, 
  uiHints = [], 
  uiHintData = {},
  onClinicSelect,
  onSlotSelect,
  onPainScaleSelect,
  isSpeaking = false,
  userName
}: MessageListProps) {
  if (messages.length === 0) {
    return null; // Don't show anything when no messages - let the greeting show
  }

  const lastMessage = messages[messages.length - 1];
  const isLastMessageFromAssistant = lastMessage?.role === "assistant";
  // Check if message mentions clinics OR if UI hints include CLINIC_LIST
  // Also show clinics if they exist in uiHintData, even without explicit hint (fallback)
  const messageMentionsClinics = lastMessage?.content?.toLowerCase().includes("here are some clinics");
  const hasClinicsData = uiHintData.clinics && uiHintData.clinics.length > 0;
  const hasClinicList = isLastMessageFromAssistant && 
    hasClinicsData && 
    (uiHints.includes("CLINIC_LIST") || messageMentionsClinics || hasClinicsData); // Show if clinics exist, even without explicit hint
  const hasSlotPicker = isLastMessageFromAssistant && uiHints.includes("SLOT_PICKER") && uiHintData.slots;
  
  // Check if message asks about pain scale (1-10)
  // Only show if assistant asked AND user hasn't responded yet
  const lastMessageContent = lastMessage?.content?.toLowerCase() || '';
  const messageAsksPainScale = 
    (lastMessageContent.includes('scale') && (lastMessageContent.includes('1') || lastMessageContent.includes('10') || lastMessageContent.includes('one') || lastMessageContent.includes('ten'))) ||
    (lastMessageContent.includes('rate') && (lastMessageContent.includes('pain') || lastMessageContent.includes('discomfort'))) ||
    (lastMessageContent.includes('how much') && lastMessageContent.includes('pain')) ||
    (lastMessageContent.includes('how would you rate') && (lastMessageContent.includes('pain') || lastMessageContent.includes('discomfort')));
  
  // Check if user has already answered the pain scale question AFTER it was asked
  // Find the index of the last assistant message that asks about pain scale
  let lastPainScaleQuestionIndex = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role === 'assistant') {
      const content = msg.content?.toLowerCase() || '';
      if (
        (content.includes('scale') && (content.includes('1') || content.includes('10') || content.includes('one') || content.includes('ten'))) ||
        (content.includes('rate') && (content.includes('pain') || content.includes('discomfort'))) ||
        (content.includes('how much') && content.includes('pain')) ||
        (content.includes('how would you rate') && (content.includes('pain') || content.includes('discomfort')))
      ) {
        lastPainScaleQuestionIndex = i;
        break;
      }
    }
  }
  
  // Check if there's a user message AFTER the pain scale question
  const userHasAnsweredPainScale = lastPainScaleQuestionIndex >= 0 && messages.some((msg, idx) => {
    if (idx <= lastPainScaleQuestionIndex) return false; // Only check messages after the question
    if (msg.role !== 'user') return false;
    const content = msg.content?.toLowerCase() || '';
    // Check if user message contains a number 1-10 or "out of 10" pattern
    return (
      /\b([1-9]|10|one|two|three|four|five|six|seven|eight|nine|ten)\s*(out\s*of\s*)?(10|ten)\b/i.test(content) ||
      /\b([1-9]|10)\s*\/\s*10\b/.test(content) ||
      (content.includes('pain') && /\b([1-9]|10)\b/.test(content)) ||
      /\b([1-9]|10)\b/.test(content) // Simple number 1-10
    );
  });
  
  const hasPainScale = isLastMessageFromAssistant && messageAsksPainScale && !userHasAnsweredPainScale;

  // Debug logging
  if (isLastMessageFromAssistant) {
    console.log("MessageList - Debug info:", {
      messageContent: lastMessage?.content?.substring(0, 50),
      uiHints,
      hasClinicsData,
      clinicCount: uiHintData.clinics?.length || 0,
      hasClinicList,
      messageMentionsClinics,
      isLastMessageFromAssistant
    });
  }

  return (
    <div className="space-y-0 w-full">
      {messages.map((message, index) => {
        const isLast = index === messages.length - 1;
        const shouldShowUIHints = isLast && isLastMessageFromAssistant;
        
        return (
          <div key={message.id}>
            <MessageBubble 
              message={message} 
              isSpeaking={isLast && isLastMessageFromAssistant && isSpeaking}
              userName={userName}
            />
            {shouldShowUIHints && (
              <div className="mt-2 sm:mt-3 md:mt-4 mb-2 sm:mb-3 md:mb-4 w-full">
                {hasClinicList && (
                  <ClinicList
                    clinics={uiHintData.clinics!}
                    onSelect={onClinicSelect || (() => {})}
                  />
                )}
                {hasSlotPicker && (
                  <SlotPicker
                    slots={uiHintData.slots!}
                    onSelect={onSlotSelect || (() => {})}
                  />
                )}
                {hasPainScale && (
                  <PainScale
                    onSelect={onPainScaleSelect || (() => {})}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
