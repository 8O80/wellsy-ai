"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");

  useEffect(() => {
    // Check if user is already authenticated
    const checkAuth = async () => {
      try {
        await getCurrentUser();
        // If authenticated, redirect to home or intended destination
        router.push(redirect || "/home");
      } catch (error) {
        // Not authenticated, stay on login page
      }
    };
    checkAuth();
  }, [router, redirect]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-black p-3 sm:p-4 md:p-6" suppressHydrationWarning>
      <Card className="w-full max-w-md sm:max-w-lg shadow-2xl border-0 glass-card" suppressHydrationWarning>
        <CardHeader className="space-y-2 px-4 sm:px-6 pt-6 pb-4">
          <CardTitle className="text-2xl sm:text-3xl font-bold text-center">
            Sign In
          </CardTitle>
          <CardDescription className="text-center text-sm sm:text-base px-2">
            Enter your email and password to access your account
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 sm:px-6 pb-6">
          <AuthForm mode="login" />
          <div className="mt-5 sm:mt-6 text-center text-sm sm:text-base">
            Don't have an account?{" "}
            <Link href="/auth/signup" className="text-primary hover:underline font-medium">
              Sign up
            </Link>
          </div>
          <div className="mt-4 text-center">
            <Button
              variant="ghost"
              onClick={() => router.push("/")}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Go to Home
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
