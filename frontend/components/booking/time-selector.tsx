"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface TimeSelectorProps {
  value: string | null;
  onChange: (time: string) => void;
  date: string | null;
  className?: string;
  disabled?: boolean;
}

// Generate time slots based on business hours (9 AM - 5 PM, 30-minute intervals)
const generateTimeSlots = (): string[] => {
  const slots: string[] = [];
  for (let hour = 9; hour < 17; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const timeString = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
      slots.push(timeString);
    }
  }
  return slots;
};

const formatTimeForDisplay = (time: string): string => {
  const [hours, minutes] = time.split(":");
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
};

export function TimeSelector({ value, onChange, date, className, disabled }: TimeSelectorProps) {
  const timeSlots = generateTimeSlots();

  if (!date) {
    return (
      <div className={cn("space-y-2", className)}>
        <Label className="flex items-center gap-2">
          <Clock className="w-4 h-4" />
          Select Time
        </Label>
        <Select disabled>
          <SelectTrigger>
            <SelectValue placeholder="Select date first" />
          </SelectTrigger>
        </Select>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor="appointment-time" className="flex items-center gap-2">
        <Clock className="w-4 h-4" />
        Select Time
      </Label>
      <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id="appointment-time" className="w-full">
          <SelectValue placeholder="Choose a time" />
        </SelectTrigger>
        <SelectContent>
          {timeSlots.map((time) => (
            <SelectItem key={time} value={time}>
              {formatTimeForDisplay(time)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
