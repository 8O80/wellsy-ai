"use client";

import { Button } from "@/components/ui/button";
import { Phone, PhoneOff, Volume2, Mic } from "lucide-react";
import { cn } from "@/lib/utils";

interface VoiceToggleProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  onCall?: () => void;
  isSpeaking?: boolean;
  isGenerating?: boolean;
  isListening?: boolean;
}

export function VoiceToggle({ enabled, onToggle, onCall, isSpeaking = false, isGenerating = false, isListening = false }: VoiceToggleProps) {
  const handleClick = () => {
    if (!enabled && onCall) {
      // If not enabled, start a call
      onCall();
    } else {
      // If enabled, toggle off
      onToggle(false);
    }
  };

  return (
    <Button
      onClick={handleClick}
      variant={enabled ? "default" : "outline"}
      className={cn(
        "rounded-2xl px-4 py-2 h-auto bg-white/80 dark:bg-[rgba(28,28,30,0.8)] backdrop-blur-xl border border-white/40 dark:border-white/15 shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 relative overflow-hidden",
        enabled && "bg-blue-500 hover:bg-blue-600 text-white border-blue-400/30 shadow-blue-500/30",
        (isSpeaking || isGenerating) && "animate-pulse"
      )}
    >
      {enabled ? (
        <>
          {/* Calling/Speaking animation - pulsing rings */}
          {(isSpeaking || isGenerating) && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="absolute w-8 h-8 border-2 border-white/50 rounded-full animate-ping" />
              <div className="absolute w-6 h-6 border-2 border-white/70 rounded-full animate-ping" style={{ animationDelay: "0.3s" }} />
            </div>
          )}
          <div className="relative z-10 flex items-center gap-2">
            {isSpeaking ? (
              <Volume2 className="w-4 h-4 animate-pulse" />
            ) : isListening ? (
              <Mic className="w-4 h-4 animate-pulse text-red-500" />
            ) : isGenerating ? (
              <Phone className="w-4 h-4 animate-pulse" />
            ) : (
              <PhoneOff className="w-4 h-4" />
            )}
            <span className="text-sm font-medium">
              {isSpeaking ? "🔊 Speaking..." : isListening ? "🎤 Listening..." : isGenerating ? "📞 Calling..." : "📞 Voice On"}
            </span>
          </div>
        </>
      ) : (
        <>
          <Phone className="w-4 h-4 mr-2" />
          <span className="text-sm font-medium">Call Wellsy AI</span>
        </>
      )}
    </Button>
  );
}
