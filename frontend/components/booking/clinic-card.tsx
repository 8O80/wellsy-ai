"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Phone, Star, Clock, Map } from "lucide-react";
import type { Clinic } from "@/types";
import { cn } from "@/lib/utils";

interface ClinicCardProps {
  clinic: Clinic;
  onSelect: () => void;
}

interface OpeningHours {
  day: string;
  hours: string;
  isOpen?: boolean;
}

const formatOpeningHours = (openingHours?: any): OpeningHours[] | null => {
  if (!openingHours) return null;

  // Handle Google Places API format with weekday_text array
  if (openingHours.weekday_text && Array.isArray(openingHours.weekday_text)) {
    return openingHours.weekday_text.map((text: string) => {
      // Format: "Monday: 9:00 AM – 5:00 PM" or "Monday: Closed"
      const colonIndex = text.indexOf(":");
      if (colonIndex === -1) {
        return {
          day: text.trim(),
          hours: "Unknown",
          isOpen: false,
        };
      }
      const day = text.substring(0, colonIndex).trim();
      const hours = text.substring(colonIndex + 1).trim();
      const isOpen = !hours.toLowerCase().includes("closed");
      return {
        day,
        hours: hours || "Closed",
        isOpen,
      };
    });
  }

  // Handle simple string format
  if (typeof openingHours === "string") {
    return [
      {
        day: "Hours",
        hours: openingHours,
        isOpen: !openingHours.toLowerCase().includes("closed"),
      },
    ];
  }

  return null;
};

export function ClinicCard({ clinic, onSelect }: ClinicCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const handleMapClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (clinic.location?.lat && clinic.location?.lng) {
      const url = `https://www.google.com/maps?q=${clinic.location.lat},${clinic.location.lng}`;
      window.open(url, "_blank");
    } else if (clinic.address) {
      const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinic.address)}`;
      window.open(url, "_blank");
    }
  };

  const handlePhoneClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (clinic.phoneNumber) {
      window.location.href = `tel:${clinic.phoneNumber}`;
    }
  };

  const openingHours = formatOpeningHours(clinic.openingHours);

  return (
    <Card
      className={cn(
        "transition-all duration-300 cursor-pointer overflow-hidden rounded-2xl",
        "bg-gradient-to-br from-slate-900/90 via-slate-800/90 to-slate-900/90",
        "backdrop-blur-xl border border-white/10 shadow-2xl",
        "hover:shadow-[0_8px_30px_rgb(0,0,0,0.4)] hover:scale-[1.02]",
        "hover:border-white/20",
        isHovered ? "border-white/30 shadow-[0_12px_40px_rgb(0,0,0,0.5)]" : ""
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onSelect}
    >
      <div className="flex">
        {/* Map Icon on Left */}
        {(clinic.location || clinic.address) && (
          <button
            onClick={handleMapClick}
            className={cn(
              "flex-shrink-0 w-16 flex items-center justify-center transition-all duration-300",
              "bg-gradient-to-br from-blue-500/90 to-blue-600/90 hover:from-blue-400 hover:to-blue-500",
              "backdrop-blur-sm text-white shadow-lg hover:shadow-xl rounded-l-2xl",
              "border-r border-white/10 hover:scale-110"
            )}
            title="View on Google Maps"
            aria-label="View clinic location on map"
            onMouseEnter={(e) => {
              e.stopPropagation();
            }}
          >
            <Map className="w-7 h-7" />
          </button>
        )}

        {/* Card Content */}
        <div className="flex-1 bg-gradient-to-br from-slate-900/95 to-slate-800/95 backdrop-blur-xl">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <CardTitle className="text-lg font-bold mb-2 leading-tight text-white">
                  {clinic.name}
                </CardTitle>
                <CardDescription className="flex items-start gap-2 text-sm text-gray-300">
                  <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-400" />
                  <span className="flex-1 break-words">{clinic.address}</span>
                </CardDescription>
              </div>
            </div>
            {clinic.distance && (
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs text-gray-400 bg-white/10 backdrop-blur-sm px-3 py-1.5 rounded-full border border-white/10">
                  {clinic.distance.toFixed(1)} km away
                </span>
              </div>
            )}
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3 mb-4">
              {/* Opening Hours */}
              {openingHours && openingHours.length > 0 && (
                <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 space-y-1.5 border border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="w-4 h-4 text-blue-400" />
                    <span className="text-xs font-semibold text-gray-300 uppercase tracking-wide">
                      Opening Hours
                    </span>
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {openingHours.map((hours, index) => (
                      <div
                        key={index}
                        className="flex justify-between items-center text-xs"
                      >
                        <span className="font-medium text-left flex-shrink-0 w-20 text-gray-300">{hours.day}</span>
                        <span
                          className={cn(
                            "text-right flex-1 ml-2",
                            hours.isOpen ? "text-white font-medium" : "text-gray-400"
                          )}
                        >
                          {hours.hours}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-4 flex-wrap">
                {clinic.rating && (
                  <div className="flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="text-sm font-semibold text-white">{clinic.rating.toFixed(1)}</span>
                    <span className="text-xs text-gray-400">rating</span>
                  </div>
                )}

                {clinic.phoneNumber && (
                  <button
                    onClick={handlePhoneClick}
                    className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-white transition-colors group"
                  >
                    <Phone className="w-4 h-4 group-hover:text-blue-400" />
                    <span className="text-xs">{clinic.phoneNumber}</span>
                  </button>
                )}
              </div>

              {clinic.types && clinic.types.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {clinic.types.slice(0, 3).map((type, index) => (
                    <span
                      key={index}
                      className="text-xs bg-blue-500/20 text-blue-300 px-2.5 py-1 rounded-full font-medium border border-blue-400/30"
                    >
                      {type.replace(/_/g, " ")}
                    </span>
                  ))}
                  {clinic.types.length > 3 && (
                    <span className="text-xs text-gray-400 px-2.5 py-1">
                      +{clinic.types.length - 3} more
                    </span>
                  )}
                </div>
              )}
            </div>

            <Button
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
              }}
              className="w-full font-semibold bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white shadow-lg hover:shadow-xl transition-all hover:scale-105 border-0 rounded-xl"
              size="lg"
            >
              Select This Clinic
            </Button>
          </CardContent>
        </div>
      </div>
    </Card>
  );
}
