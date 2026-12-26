"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { PasswordField } from "./password-field";
import { CountryCodeSelector } from "./country-code-selector";
import { login, signup } from "@/lib/api";

interface AuthFormProps {
  mode: "login" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    countryCode: "+1",
    phoneNumber: "",
    email: "",
    password: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      let data;
      if (mode === "login") {
        data = await login(formData.email, formData.password);
      } else {
        // Validate required fields for signup
        if (!formData.firstName || !formData.lastName || !formData.phoneNumber) {
          toast({
            title: "Missing Information",
            description: "Please fill in all required fields",
            variant: "destructive",
          });
          setLoading(false);
          return;
        }
        const fullPhoneNumber = `${formData.countryCode}${formData.phoneNumber}`;
        data = await signup(
          formData.email,
          formData.password,
          formData.firstName,
          formData.lastName,
          fullPhoneNumber
        );
      }

      // Authentication uses httpOnly cookies, no need to store token
      if (data.success) {
        console.log("[Auth] Login successful, response:", data);
        
        toast({
          title: mode === "login" ? "Welcome back!" : "Account created!",
          description: mode === "login" ? "Redirecting to home..." : "Please complete your profile...",
        });

        // Longer delay to ensure cookie is set before redirect
        // Also check if cookie is available (though httpOnly cookies aren't accessible via JS)
        setTimeout(() => {
          if (mode === "login") {
            // Use window.location for a hard redirect to ensure page reloads
            const redirectPath = redirect || "/home";
            console.log("[Auth] Redirecting to:", redirectPath);
            console.log("[Auth] Cookies available:", document.cookie);
            window.location.href = redirectPath;
          } else {
            // Redirect to complete profile page after signup
            console.log("[Auth] Redirecting to complete profile");
            window.location.href = "/auth/complete-profile";
          }
        }, 500); // Increased delay to 500ms
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6" suppressHydrationWarning>
      {mode === "signup" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div className="space-y-2">
              <Label htmlFor="firstName" className="text-sm sm:text-base font-medium">
                First Name
              </Label>
              <Input
                id="firstName"
                type="text"
                placeholder="John"
                required={mode === "signup"}
                value={formData.firstName}
                onChange={(e) =>
                  setFormData({ ...formData, firstName: e.target.value })
                }
                className="w-full h-11 sm:h-10 text-base sm:text-sm"
                autoComplete="given-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName" className="text-sm sm:text-base font-medium">
                Last Name
              </Label>
              <Input
                id="lastName"
                type="text"
                placeholder="Doe"
                required={mode === "signup"}
                value={formData.lastName}
                onChange={(e) =>
                  setFormData({ ...formData, lastName: e.target.value })
                }
                className="w-full h-11 sm:h-10 text-base sm:text-sm"
                autoComplete="family-name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phoneNumber" className="text-sm sm:text-base font-medium">
              Phone Number
            </Label>
            <div className="flex gap-2">
              <CountryCodeSelector
                value={formData.countryCode}
                onValueChange={(code) =>
                  setFormData({ ...formData, countryCode: code })
                }
                className="w-[140px] sm:w-[160px] shrink-0"
              />
              <Input
                id="phoneNumber"
                type="tel"
                placeholder="(555) 123-4567"
                required={mode === "signup"}
                value={formData.phoneNumber}
                onChange={(e) =>
                  setFormData({ ...formData, phoneNumber: e.target.value })
                }
                className="flex-1 h-11 sm:h-10 text-base sm:text-sm"
                autoComplete="tel"
              />
            </div>
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor="email" className="text-sm sm:text-base font-medium">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="you@example.com"
          required
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          className="w-full h-11 sm:h-10 text-base sm:text-sm"
          autoComplete="email"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password" className="text-sm sm:text-base font-medium">
          Password
        </Label>
        <PasswordField
          id="password"
          value={formData.password}
          onChange={(e) =>
            setFormData({ ...formData, password: e.target.value })
          }
          required
          className="h-11 sm:h-10 text-base sm:text-sm"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />
      </div>

      <Button 
        type="submit" 
        className="w-full h-11 sm:h-10 text-base sm:text-sm font-semibold mt-2" 
        disabled={loading}
      >
        {loading ? "Loading..." : mode === "login" ? "Sign In" : "Sign Up"}
      </Button>
    </form>
  );
}
