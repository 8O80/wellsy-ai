"use client";

import { ClinicCard } from "./clinic-card";
import type { Clinic } from "@/types";
import { MapPin } from "lucide-react";

interface ClinicListProps {
  clinics: Clinic[];
  onSelect: (clinicId: string) => void;
}

export function ClinicList({ clinics, onSelect }: ClinicListProps) {
  if (clinics.length === 0) {
    return (
      <div className="text-center py-12">
        <MapPin className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">No clinics found nearby</p>
        <p className="text-sm text-muted-foreground mt-2">Try expanding your search radius</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4">
      <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        {clinics.map((clinic, index) => {
          const clinicId = clinic._id || clinic.id || clinic.placeId || `clinic-${index}`;
          return (
            <ClinicCard
              key={clinicId}
              clinic={{ ...clinic, id: clinicId }}
              onSelect={() => onSelect(clinicId)}
            />
          );
        })}
      </div>
    </div>
  );
}
