"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      await getCurrentUser();
      setIsAuthenticated(true);
    } catch (error) {
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50/50 via-blue-50/30 to-transparent dark:from-gray-900 dark:via-indigo-950 dark:to-blue-950 flex flex-col items-center justify-center p-4">
      <div className="text-center space-y-8">
        {/* Logo - Modern and clean */}
        <div className="flex flex-col items-center gap-4 mb-4">
          <div className="relative">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white dark:bg-gray-900/50 flex items-center justify-center shadow-xl shadow-blue-200/30 dark:shadow-black/50 border border-gray-100 dark:border-gray-800/50 overflow-hidden backdrop-blur-sm transition-transform duration-300 hover:scale-105">
              <img 
                src="/logo.png" 
                alt="Wellsy Logo" 
                className="w-20 h-20 sm:w-24 sm:h-24 object-contain"
              />
            </div>
            {/* Subtle glow effect */}
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-blue-500/10 via-transparent to-purple-500/10 pointer-events-none"></div>
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight mb-1">
              Wellsy
            </h2>
            <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 font-medium">
              AI that cares
            </p>
          </div>
        </div>
        
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold text-gray-800 dark:text-white">
          Your health companion
        </h1>
        {!loading && isAuthenticated && (
          <Button
            onClick={() => router.push("/home")}
            size="lg"
            className="text-base sm:text-lg px-8 sm:px-10 py-6 sm:py-7 rounded-3xl shadow-lg shadow-blue-300/40 hover:shadow-xl hover:shadow-blue-400/50 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] bg-gradient-to-r from-blue-500 via-blue-500 to-blue-600 hover:from-blue-600 hover:via-blue-600 hover:to-blue-700"
          >
            Go to Home
          </Button>
        )}
      </div>
    </div>
  );
}
