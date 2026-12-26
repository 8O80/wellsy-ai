"use client";

import Image from "next/image";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Message } from "@/types";
import { AudioPlayer } from "./audio-player";

interface MessageBubbleProps {
  message: Message;
  isSpeaking?: boolean;
  userName?: string;
}

export function MessageBubble({ message, isSpeaking = false, userName }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const userInitial = userName ? userName.charAt(0).toUpperCase() : "U";

  return (
    <div
      className={cn(
        "flex w-full py-2 sm:py-3 md:py-4",
        isUser ? "justify-end" : "justify-start"
      )}
    >
      <div className={cn(
        "flex gap-2 sm:gap-3 md:gap-4 w-full max-w-[85%] sm:max-w-[75%] md:max-w-[65%] lg:max-w-3xl",
        isUser ? "flex-row-reverse" : ""
      )}>
        {/* Avatar */}
        <div className="flex-shrink-0">
          {isUser ? (
            <div className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold text-xs sm:text-sm shadow-md">
              {userInitial}
            </div>
          ) : (
            <div className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 rounded-full bg-transparent flex items-center justify-center overflow-hidden">
              <Image
                src="/logo.png"
                alt="Wellsy AI"
                width={36}
                height={36}
                className="rounded-full object-contain w-full h-full"
              />
            </div>
          )}
        </div>

        {/* Message Content */}
        <div className="flex-1 min-w-0">
          <div
            className={cn(
              "rounded-2xl sm:rounded-3xl px-3 py-2.5 sm:px-4 sm:py-3 md:px-5 md:py-3.5",
              "shadow-sm sm:shadow-md",
              isUser
                ? "bg-blue-500 text-white rounded-tr-sm sm:rounded-tr-md"
                : "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-tl-sm sm:rounded-tl-md"
            )}
          >
            <div className="flex items-start gap-2">
              <p className={cn(
                "text-sm sm:text-base md:text-[15px] whitespace-pre-wrap leading-relaxed flex-1 break-words",
                isUser ? "text-white" : "text-gray-900 dark:text-gray-100"
              )}>
                {message.content}
              </p>
              {isSpeaking && !isUser && (
                <div className="flex-shrink-0 mt-0.5 sm:mt-1">
                  <div className="flex items-center gap-1 sm:gap-1.5 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800">
                    <Volume2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-600 dark:text-blue-400 animate-pulse" />
                    <span className="text-[10px] sm:text-xs text-blue-600 dark:text-blue-400 font-medium hidden sm:inline">Speaking</span>
                  </div>
                </div>
              )}
            </div>
            {message.audioUrl && !isUser && (
              <div className="mt-2 sm:mt-3">
                <AudioPlayer audioUrl={message.audioUrl} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
