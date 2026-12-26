"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, MapPin } from "lucide-react";
import type { Appointment } from "@/types";

interface AppointmentSummaryCardProps {
  appointment: Appointment;
}

export function AppointmentSummaryCard({
  appointment,
}: AppointmentSummaryCardProps) {
  const formatDateTime = (isoString: string) => {
    const date = new Date(isoString);
    return {
      date: date.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
      time: date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }),
    };
  };

  const startDateTime = formatDateTime(appointment.startTime);
  const statusColors: Record<string, string> = {
    confirmed: "bg-green-500/20 text-green-700 dark:text-green-400 border-green-500/30",
    pending: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
    cancelled: "bg-red-500/20 text-red-700 dark:text-red-400 border-red-500/30",
    completed: "bg-blue-500/20 text-blue-700 dark:text-blue-400 border-blue-500/30",
  };

  return (
    <Card className="hover:shadow-2xl dark:hover:shadow-black/50 transition-all duration-300 glass-card">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <CardTitle className="text-lg sm:text-xl mb-2">{appointment.clinic.name}</CardTitle>
            <CardDescription className="flex items-center gap-1.5 mt-1 text-sm">
              <MapPin className="w-4 h-4 text-blue-400" />
              <span>{appointment.clinic.address}</span>
            </CardDescription>
          </div>
          <Badge className={`${statusColors[appointment.status] || statusColors.pending} border rounded-2xl px-3 py-1 text-xs font-medium shrink-0`}>
            {appointment.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-900/20">
              <Calendar className="w-4 h-4 text-blue-500 dark:text-blue-400" />
            </div>
            <span className="text-sm text-gray-700 dark:text-gray-300">{startDateTime.date}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-purple-50 dark:bg-purple-900/20">
              <Clock className="w-4 h-4 text-purple-500 dark:text-purple-400" />
            </div>
            <span className="text-sm text-gray-700 dark:text-gray-300">{startDateTime.time}</span>
          </div>
          {appointment.reasonSummary && (
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Reason:</p>
              <p className="text-sm">{appointment.reasonSummary}</p>
            </div>
          )}
          {appointment.confirmation && (
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Confirmation:</p>
              <p className="text-sm">{appointment.confirmation}</p>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-4">
            Created: {new Date(appointment.createdAt).toLocaleString()}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
