"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TimeSlot } from "@/types";

interface SlotPickerProps {
  slots: TimeSlot[];
  onSelect: (date: string, time: string) => void;
}

export function SlotPicker({ slots, onSelect }: SlotPickerProps) {
  // Group slots by date
  const slotsByDate = slots.reduce((acc, slot) => {
    const date = new Date(slot.startTime).toISOString().split("T")[0];
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(slot);
    return acc;
  }, {} as Record<string, TimeSlot[]>);

  const dates = Object.keys(slotsByDate).sort();
  const [selectedDate, setSelectedDate] = useState(dates[0] || "");

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const availableSlots = slotsByDate[selectedDate]?.filter(
    (slot) => slot.available
  ) || [];

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Select a Time Slot</h3>
      <Tabs value={selectedDate} onValueChange={setSelectedDate}>
        <TabsList className="grid w-full grid-cols-3">
          {dates.slice(0, 3).map((date) => (
            <TabsTrigger key={date} value={date}>
              {formatDate(date)}
            </TabsTrigger>
          ))}
        </TabsList>
        {dates.map((date) => (
          <TabsContent key={date} value={date}>
            <div className="grid grid-cols-4 gap-2">
              {slotsByDate[date]
                ?.filter((slot) => slot.available)
                .map((slot) => (
                  <Button
                    key={`${slot.startTime}`}
                    variant="outline"
                    onClick={() => {
                      const timeStr = formatTime(slot.startTime);
                      onSelect(date, timeStr);
                    }}
                    className="h-12"
                  >
                    {formatTime(slot.startTime)}
                  </Button>
                ))}
            </div>
            {availableSlots.length === 0 && (
              <p className="text-center text-muted-foreground py-4">
                No available slots for this date
              </p>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
