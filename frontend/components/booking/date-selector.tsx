"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

interface DateSelectorProps {
  value: string | null;
  onChange: (date: string) => void;
  minDate?: string;
  className?: string;
}

export function DateSelector({ value, onChange, minDate, className }: DateSelectorProps) {
  // Get today's date in YYYY-MM-DD format
  const today = new Date().toISOString().split("T")[0];
  const min = minDate || today;

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor="appointment-date" className="flex items-center gap-2">
        <Calendar className="w-4 h-4" />
        Select Date
      </Label>
      <Input
        id="appointment-date"
        type="date"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        min={min}
        className="w-full"
      />
    </div>
  );
}
