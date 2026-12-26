"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard/dashboard-layout";
import { AppointmentSummaryCard } from "@/components/booking/appointment-summary-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAppointments, getUserProfile } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { Appointment, UserProfile } from "@/types";
import { Calendar, MessageSquare } from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [profileData, appointmentsData] = await Promise.all([
        getUserProfile().catch(() => null),
        getAppointments().catch(() => []),
      ]);
      
      setProfile(profileData);
      const mappedAppointments = appointmentsData.map((apt: any) => ({
        ...apt,
        id: apt._id || apt.id,
      }));
      setAppointments(mappedAppointments);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getUserName = () => {
    if (profile?.firstName) {
      return profile.firstName;
    }
    if (profile?.lastName) {
      return profile.lastName;
    }
    return "there";
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen">
        {/* Greeting Section */}
        <div className="relative overflow-hidden pt-6 sm:pt-10 pb-8 sm:pb-12">
          <div className="absolute inset-0 bg-gradient-to-b from-purple-50/40 via-blue-50/20 to-transparent dark:from-black/20 dark:via-black/10 dark:to-transparent"></div>
          <div className="container mx-auto px-4 sm:px-6 relative z-10">
            {/* Logo - Modern and clean */}
            <div className="mb-8 sm:mb-10 flex items-center gap-4">
              <div className="relative">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white dark:bg-gray-900/50 flex items-center justify-center shadow-lg shadow-blue-200/20 dark:shadow-black/40 border border-gray-100 dark:border-gray-800/50 overflow-hidden backdrop-blur-sm">
                  <img 
                    src="/logo.png" 
                    alt="Wellsy Logo" 
                    className="w-12 h-12 sm:w-16 sm:h-16 object-contain"
                  />
                </div>
                {/* Subtle glow effect */}
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-500/10 via-transparent to-purple-500/10 pointer-events-none"></div>
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">
                  Wellsy
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium">
                  AI Health Assistant
                </p>
              </div>
            </div>
            
            {/* Greeting Text - Larger, friendlier */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold text-gray-800 dark:text-gray-100 mb-4 sm:mb-6 leading-[1.1] tracking-tight">
              Hi, I'm Wellsy.<br />
              <span className="text-gray-600 dark:text-gray-300 font-normal">Your health companion.</span>
            </h1>
            
            {/* CTA Button - Softer, friendlier */}
            <Button
              onClick={() => router.push("/chat")}
              className="mt-8 sm:mt-10 h-14 sm:h-16 px-8 sm:px-10 rounded-3xl bg-gradient-to-r from-blue-500 via-blue-500 to-blue-600 hover:from-blue-600 hover:via-blue-600 hover:to-blue-700 text-white text-base sm:text-lg font-semibold shadow-lg shadow-blue-300/40 hover:shadow-xl hover:shadow-blue-400/50 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
            >
              Start symptom assessment
              <svg className="ml-3 w-5 h-5 sm:w-6 sm:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <div className="container mx-auto px-4 sm:px-6 pb-20 sm:pb-8">
          {loading ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">Loading...</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Featured Section */}
              <div>
                <h2 className="text-base sm:text-lg font-medium text-gray-600 dark:text-gray-400 mb-5 sm:mb-6">
                  Featured
                </h2>
                
                {/* Track Symptoms Card - Large Featured Card with 3D Character */}
                <Card className="overflow-hidden cursor-pointer hover:shadow-2xl transition-all duration-500 hover:scale-[1.01] border-0 glass-card" onClick={() => router.push("/chat")}>
                  <CardContent className="p-0">
                    <div className="relative bg-gradient-to-b from-blue-50/90 via-purple-50/70 to-blue-50/50 dark:from-blue-900/30 dark:via-purple-900/20 dark:to-blue-900/20 backdrop-blur-sm">
                      {/* 3D Character Section - More prominent and friendly */}
                      <div className="flex items-center justify-center pt-10 sm:pt-12 pb-6 relative">
                        <div className="relative">
                          {/* Main Character - Larger, more rounded, friendly */}
                          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-br from-orange-200 via-orange-250 to-orange-300 dark:from-orange-600 dark:via-orange-700 dark:to-orange-800 flex items-center justify-center shadow-xl shadow-orange-200/30 dark:shadow-orange-900/30 relative overflow-hidden">
                            {/* Face with friendly expression */}
                            <div className="text-7xl sm:text-8xl relative z-10">😊</div>
                            {/* Soft glow effect */}
                            <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent rounded-full"></div>
                          </div>
                          {/* Emoji companions - floating, friendly */}
                          <div className="absolute -top-3 -left-6 sm:-left-8 text-4xl sm:text-5xl animate-bounce" style={{ animationDuration: '2s', animationDelay: '0s' }}>😐</div>
                          <div className="absolute -top-3 -right-6 sm:-right-8 text-4xl sm:text-5xl animate-bounce" style={{ animationDuration: '2.5s', animationDelay: '0.5s' }}>😔</div>
                        </div>
                      </div>
                      
                      {/* Speech bubble - Softer, more rounded */}
                      <div className="px-6 sm:px-8 pb-8 sm:pb-10">
                        <div className="bg-white/90 dark:bg-[rgba(28,28,30,0.85)] backdrop-blur-xl rounded-3xl p-6 sm:p-7 shadow-xl dark:shadow-black/40 border border-white/40 dark:border-white/15 relative">
                          {/* Speech bubble tail */}
                          <div className="absolute -top-4 right-12 sm:right-16 w-8 h-8 bg-white/95 dark:bg-gray-800/95 transform rotate-45 rounded-tl-lg"></div>
                          <h3 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-gray-100 mb-3 leading-tight">
                            Track symptoms
                          </h3>
                          <p className="text-base sm:text-lg text-gray-600 dark:text-gray-400 leading-relaxed">
                            Understand symptoms and spot patterns in your health
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Appointments Section */}
              {appointments.length > 0 && (
                <div className="mt-8 sm:mt-10">
                  <div className="flex items-center justify-between mb-5 sm:mb-6">
                    <h2 className="text-base sm:text-lg font-medium text-gray-600 dark:text-gray-400 flex items-center gap-2">
                      <Calendar className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500" />
                      My Appointments
                    </h2>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push("/appointments")}
                      className="text-xs sm:text-sm text-blue-500 hover:text-blue-600 dark:text-blue-400 rounded-2xl"
                    >
                      View All
                    </Button>
                  </div>

                  <div className="grid gap-4 sm:gap-6">
                    {appointments.slice(0, 3).map((appointment) => (
                      <AppointmentSummaryCard
                        key={appointment.id}
                        appointment={appointment}
                      />
                    ))}
                    {appointments.length > 3 && (
                      <div className="text-center pt-2">
                        <Button
                          variant="outline"
                          onClick={() => router.push("/appointments")}
                          className="rounded-2xl"
                        >
                          View {appointments.length - 3} more appointment
                          {appointments.length - 3 > 1 ? "s" : ""}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
