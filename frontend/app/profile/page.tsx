"use client";

import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/dashboard/dashboard-layout";
import { ProfileForm } from "@/components/profile/profile-form";
import { MemoryCard } from "@/components/profile/memory-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getUserProfile, getMemorySummary, getCurrentUser } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { UserProfile, User } from "@/types";
import { User as UserIcon } from "lucide-react";
import Image from "next/image";

export default function ProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [memorySummary, setMemorySummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [profileData, userData, memoryData] = await Promise.all([
        getUserProfile().catch(() => null),
        getCurrentUser().catch(() => null),
        getMemorySummary().catch(() => null),
      ]);
      setProfile(profileData);
      setUser(userData);
      setMemorySummary(memoryData);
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

  const getInitials = () => {
    const firstName = profile?.firstName || "";
    const lastName = profile?.lastName || "";
    if (firstName || lastName) {
      return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
    }
    return user?.email?.charAt(0).toUpperCase() || "U";
  };

  const getFullName = () => {
    if (profile?.firstName || profile?.lastName) {
      return `${profile.firstName || ""} ${profile.lastName || ""}`.trim();
    }
    return user?.email?.split("@")[0] || "User";
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-background">
        {loading ? (
          <div className="flex items-center justify-center min-h-[60vh]">
            <p className="text-muted-foreground">Loading profile...</p>
          </div>
        ) : (
          <div className="w-full">
            {/* Banner and Profile Header Section */}
            <div className="relative w-full px-4 sm:px-6 pt-6">
              {/* Banner Image - Smaller and Rounded */}
              <div className="relative w-full max-w-4xl mx-auto h-40 sm:h-48 md:h-56 overflow-hidden rounded-3xl">
                <Image
                  src="/banner.png"
                  alt="Profile Banner"
                  fill
                  className="object-cover"
                  priority
                />
              </div>

              {/* Profile Image - Centered and Overlapping */}
              <div className="flex justify-center -mt-16 sm:-mt-20 md:-mt-24">
                <div className="relative">
                  <div className="w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 rounded-full bg-gray-600 dark:bg-gray-700 border-4 border-background dark:border-card flex items-center justify-center shadow-xl overflow-hidden">
                    <span className="text-3xl sm:text-4xl md:text-5xl font-semibold text-white">
                      {getInitials()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Profile Info - Below the image */}
              <div className="flex flex-col items-center mt-4 sm:mt-6 mb-6">
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-1">
                  {getFullName()}
                </h1>
                {user?.email && (
                  <p className="text-sm sm:text-base text-muted-foreground mb-3">
                    {user.email}
                  </p>
                )}
                {user?.patientId && (
                  <Badge className="text-sm px-3 py-1.5 bg-blue-500/20 text-blue-700 dark:text-blue-400 border-blue-500/30">
                    <UserIcon className="h-3.5 w-3.5 mr-1.5" />
                    {user.patientId}
                  </Badge>
                )}
              </div>
            </div>

            {/* Content Section */}
            <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
              {profile && <ProfileForm initialProfile={profile} />}
              <MemoryCard memorySummary={memorySummary} />
            </main>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
