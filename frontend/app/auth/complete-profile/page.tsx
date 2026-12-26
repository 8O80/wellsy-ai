"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateUserProfile } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function CompleteProfilePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [yearOfBirth, setYearOfBirth] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const currentYear = new Date().getFullYear();
    const year = parseInt(yearOfBirth);
    
    if (!yearOfBirth || year < 1900 || year > currentYear) {
      toast({
        title: "Invalid Year",
        description: `Please enter a valid year of birth (1900-${currentYear})`,
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      // Calculate age from year of birth
      const age = currentYear - year;
      await updateUserProfile({ age, dateOfBirth: new Date(year, 0, 1).toISOString() });
      
      toast({
        title: "Profile Updated",
        description: "Your year of birth has been saved successfully",
      });

      router.push("/home");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save year of birth",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-blue-50 to-transparent dark:from-gray-900 dark:to-black p-4 sm:p-6">
      <Card className="w-full max-w-md sm:max-w-lg shadow-2xl border-0 glass-card">
        <CardHeader className="space-y-2 px-4 sm:px-6 pt-6">
          <CardTitle className="text-2xl sm:text-3xl font-bold text-center">
            Complete Your Profile
          </CardTitle>
          <CardDescription className="text-center text-sm sm:text-base px-2">
            Help us personalize your experience
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6 pb-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="yearOfBirth" className="text-sm sm:text-base font-medium">
                Year of Birth
              </Label>
              <Input
                id="yearOfBirth"
                type="number"
                min="1900"
                max={new Date().getFullYear()}
                placeholder="e.g., 1990"
                required
                value={yearOfBirth}
                onChange={(e) => setYearOfBirth(e.target.value)}
                className="w-full h-11 sm:h-10 text-base sm:text-sm"
              />
              <p className="text-xs text-muted-foreground">
                This helps us provide better health recommendations
              </p>
            </div>

            <Button 
              type="submit" 
              className="w-full h-11 sm:h-10 text-base sm:text-sm font-semibold" 
              disabled={loading}
            >
              {loading ? "Saving..." : "Continue"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full text-sm"
              onClick={() => router.push("/home")}
              disabled={loading}
            >
              Skip for now
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
