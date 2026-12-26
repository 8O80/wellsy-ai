"use client";

import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface SafetyBannerProps {
  uiHints: string[];
}

export function SafetyBanner({ uiHints }: SafetyBannerProps) {
  const hasUrgent = uiHints.includes("SAFETY_URGENT");

  if (!hasUrgent) return null;

  return (
    <div className="bg-destructive text-destructive-foreground p-4 flex items-center gap-3">
      <AlertTriangle className="w-5 h-5 flex-shrink-0" />
      <div className="flex-1">
        <p className="font-semibold">Urgent Medical Guidance</p>
        <p className="text-sm">
          Please seek immediate medical attention if you have urgent symptoms. Call 911 or go to the nearest emergency room.
        </p>
      </div>
    </div>
  );
}
