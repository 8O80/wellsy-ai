"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard/dashboard-layout";
import { AppointmentSummaryCard } from "@/components/booking/appointment-summary-card";
import { Button } from "@/components/ui/button";
import { getAppointments } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { Appointment } from "@/types";
import { MessageSquare } from "lucide-react";

export default function AppointmentsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAppointments();
  }, []);

  const loadAppointments = async () => {
    try {
      setLoading(true);
      const data = await getAppointments();
      // Map _id to id for compatibility
      const mappedAppointments = data.map((apt: any) => ({
        ...apt,
        id: apt._id || apt.id,
      }));
      setAppointments(mappedAppointments);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to load appointments",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-background">
        <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <h1 className="text-2xl sm:text-3xl font-bold mb-6">My Appointments</h1>
          
          {loading ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">Loading appointments...</p>
            </div>
          ) : appointments.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-lg text-muted-foreground mb-4">
                No appointments yet
              </p>
              <Button 
                onClick={() => router.push("/chat")}
                className="flex items-center gap-2 mx-auto"
              >
                <MessageSquare className="h-4 w-4" />
                Book an Appointment
              </Button>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-6">
              {appointments.map((appointment) => (
                <AppointmentSummaryCard
                  key={appointment.id}
                  appointment={appointment}
                />
              ))}
            </div>
          )}
        </main>
      </div>
    </DashboardLayout>
  );
}
