"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, MapPin, Calendar, FileText } from "lucide-react";
import { ClinicCard } from "@/components/booking/clinic-card";
import type { Clinic, Message } from "@/types";
import { cn } from "@/lib/utils";

interface PatientLogProps {
  messages: Message[];
  clinics?: Clinic[];
  onClinicSelect?: (clinicId: string) => void;
}

interface ExtractedInfo {
  painLevel?: number;
  problem?: string;
  location?: string;
}

export function PatientLog({ messages, clinics, onClinicSelect }: PatientLogProps) {
  const [extractedInfo, setExtractedInfo] = useState<ExtractedInfo>({});

  useEffect(() => {
    // Debug: Log clinics when they change
    if (clinics && clinics.length > 0) {
      console.log("PatientLog: Clinics received:", clinics);
    }
  }, [clinics]);

  useEffect(() => {
    // Extract pain level and problem from messages
    const userMessages = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join(" ");

    const info: ExtractedInfo = {};

    // Extract pain level (e.g., "pain is 7 out of 10", "7/10", "level 8")
    const painPatterns = [
      /(?:pain|level|rate|scale).*?(\d+)\s*(?:out of|\/|on a scale of)\s*10/i,
      /(\d+)\s*(?:out of|\/)\s*10.*?(?:pain|level|rate|scale)/i,
      /(?:pain|level).*?(\d+)/i,
    ];

    for (const pattern of painPatterns) {
      const match = userMessages.match(pattern);
      if (match) {
        const level = parseInt(match[1], 10);
        if (level >= 0 && level <= 10) {
          info.painLevel = level;
          break;
        }
      }
    }

    // Extract problem description (first user message or messages containing symptoms)
    const symptomKeywords = [
      "pain",
      "ache",
      "hurt",
      "symptom",
      "problem",
      "issue",
      "feeling",
      "unwell",
      "sick",
      "fever",
      "cough",
      "headache",
      "nausea",
      "dizziness",
    ];

    const firstUserMessage = messages.find((m) => m.role === "user");
    if (firstUserMessage) {
      const hasSymptom = symptomKeywords.some((keyword) =>
        firstUserMessage.content.toLowerCase().includes(keyword)
      );
      if (hasSymptom) {
        // Extract a concise problem description (first sentence or first 100 chars)
        const problemText = firstUserMessage.content
          .split(/[.!?]/)[0]
          .trim()
          .substring(0, 150);
        if (problemText.length > 10) {
          info.problem = problemText;
        }
      }
    }

    // Extract location if mentioned
    const locationPatterns = [
      /(?:in|at|near|located in|from)\s+([A-Z][a-zA-Z\s,]+(?:QC|Quebec|Montreal|Laval|Toronto|Ontario)?)/,
      /([A-Z][a-zA-Z\s]+(?:QC|Quebec|Montreal|Laval|Toronto|Ontario))/,
    ];

    for (const pattern of locationPatterns) {
      const match = userMessages.match(pattern);
      if (match && match[1].length > 2 && match[1].length < 50) {
        info.location = match[1].trim();
        break;
      }
    }

    setExtractedInfo(info);
  }, [messages]);

  const hasInfo = extractedInfo.painLevel !== undefined || extractedInfo.problem || extractedInfo.location || (clinics && clinics.length > 0);

  // Always show if there are clinics, even if no other info
  if (!hasInfo && (!clinics || clinics.length === 0)) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <div className="text-center text-muted-foreground">
          <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p className="text-sm">No information extracted yet</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 hide-scrollbar">
      <div className="sticky top-0 bg-white/95 dark:bg-[rgba(28,28,30,0.95)] backdrop-blur-xl rounded-2xl p-4 border border-white/40 dark:border-white/15 shadow-lg z-10 mb-4">
        <h2 className="text-xl font-bold flex items-center gap-2 mb-2">
          <FileText className="w-5 h-5" />
          Patient Log
        </h2>
        <p className="text-sm text-muted-foreground">Information extracted from conversation</p>
      </div>

      {/* Pain Level */}
      {extractedInfo.painLevel !== undefined && (
        <Card className="border-2 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="w-5 h-5 text-red-500" />
              Pain Level
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="text-4xl font-bold text-red-500">
                    {extractedInfo.painLevel}
                  </span>
                  <span className="text-lg text-muted-foreground">/ 10</span>
                </div>
                <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                  <div
                    className={cn(
                      "h-full transition-all duration-500 rounded-full",
                      extractedInfo.painLevel <= 3
                        ? "bg-green-500"
                        : extractedInfo.painLevel <= 6
                        ? "bg-yellow-500"
                        : "bg-red-500"
                    )}
                    style={{ width: `${(extractedInfo.painLevel / 10) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Problem Description */}
      {extractedInfo.problem && (
        <Card className="border-2 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-500" />
              Problem
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed">{extractedInfo.problem}</p>
          </CardContent>
        </Card>
      )}

      {/* Location */}
      {extractedInfo.location && (
        <Card className="border-2 shadow-lg">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <MapPin className="w-5 h-5 text-purple-500" />
              Location
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{extractedInfo.location}</p>
          </CardContent>
        </Card>
      )}

      {/* Clinics */}
      {clinics && clinics.length > 0 && (
        <div className="space-y-4">
          <Card className="border-2 shadow-lg bg-gradient-to-br from-green-50 to-blue-50 dark:from-green-950/20 dark:to-blue-950/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="w-5 h-5 text-green-500" />
                Nearby Clinics
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {clinics.length} {clinics.length === 1 ? "clinic" : "clinics"} found - Select one to continue
              </p>
            </CardHeader>
          </Card>
          <div className="space-y-3">
            {clinics.map((clinic, index) => {
              const clinicId = clinic._id || clinic.id || clinic.placeId || `clinic-${index}`;
              return (
                <div 
                  key={clinicId} 
                  className="transform transition-all duration-200 hover:scale-[1.02]"
                >
                  <ClinicCard
                    clinic={{ ...clinic, id: clinicId }}
                    onSelect={() => {
                      console.log("Clinic selected:", clinicId, clinic);
                      onClinicSelect?.(clinicId);
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
