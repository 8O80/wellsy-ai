"use client";

import { useState, KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Mic } from "lucide-react";
import { MicButton } from "./mic-button";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  showMic?: boolean;
}

export function ChatInput({ onSend, disabled, showMic = false }: ChatInputProps) {
  const [input, setInput] = useState("");

  const handleSend = () => {
    if (input.trim() && !disabled) {
      onSend(input.trim());
      setInput("");
    }
  };

  const handleTranscript = (text: string) => {
    setInput(text);
    // Optionally auto-send after voice input
    // onSend(text);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex gap-2 sm:gap-3 items-end w-full">
      {/* Input Bar with Mic Inside */}
      <div className="relative flex-1">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Start Typing Your Health Issues"
          disabled={disabled}
          className={cn(
            "min-h-[48px] sm:min-h-[52px] md:min-h-[56px] max-h-[120px] resize-none w-full rounded-xl sm:rounded-2xl",
            "bg-white/90 dark:bg-[rgba(28,28,30,0.85)] backdrop-blur-xl",
            "border border-gray-200/50 dark:border-gray-700/50",
            "text-sm sm:text-base placeholder:text-gray-400 dark:placeholder:text-gray-500",
            "px-3 py-2.5 sm:px-4 sm:py-3 pr-10 sm:pr-12",
            "shadow-lg sm:shadow-xl dark:shadow-black/30",
            "focus-visible:ring-2 focus-visible:ring-blue-400/50 focus-visible:outline-none",
            "focus-visible:border-blue-400/50",
            "transition-all duration-200"
          )}
          rows={1}
        />
        {/* Mic Button Inside Input */}
        {showMic && (
          <div className="absolute right-2 sm:right-3 bottom-2 sm:bottom-3">
            <MicButton
              onTranscript={handleTranscript}
              disabled={disabled}
              compact={true}
            />
          </div>
        )}
      </div>
      
      {/* Send Button - Glassy */}
      <Button
        onClick={handleSend}
        disabled={disabled || !input.trim()}
        size="icon"
        className={cn(
          "h-[48px] w-[48px] sm:h-[52px] sm:w-[52px] md:h-[56px] md:w-[56px] rounded-full shrink-0",
          "bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700",
          "border-0",
          "shadow-lg sm:shadow-xl dark:shadow-black/30",
          "hover:shadow-xl sm:hover:shadow-2xl hover:scale-105 active:scale-95",
          "transition-all duration-300",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100",
          "text-white"
        )}
      >
        <Send className="w-4 h-4 sm:w-5 sm:h-5" />
      </Button>
    </div>
  );
}
