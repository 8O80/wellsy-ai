"use client";

import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Home, MessageSquare, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileBottomNav() {
  const router = useRouter();
  const pathname = usePathname();

  const navItems = [
    { path: "/home", label: "Home", icon: Home },
    { path: "/chat", label: "Wellsy", icon: MessageSquare },
    { path: "/profile", label: "Profile", icon: User },
  ];

  return (
    <nav className="fixed bottom-4 left-4 right-4 z-50 sm:hidden">
      <div className="rounded-3xl bg-white/95 dark:bg-[rgba(28,28,30,0.95)] backdrop-blur-xl border border-gray-200/50 dark:border-gray-800/50 shadow-2xl shadow-black/10 dark:shadow-black/40 overflow-hidden">
        <div className="flex items-center justify-around h-16 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.path || 
              (item.path === "/home" && (pathname === "/" || pathname === "/home"));
            return (
              <button
                key={item.path}
                onClick={() => router.push(item.path)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 h-full flex-1 rounded-2xl",
                  "transition-all duration-200 ease-out",
                  "relative group",
                  isActive 
                    ? "text-blue-600 dark:text-blue-400" 
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                )}
              >
                {/* Active indicator background */}
                {isActive && (
                  <div className="absolute inset-0 rounded-2xl bg-blue-50 dark:bg-blue-950/30 mx-2 transition-all duration-200" />
                )}
                
                {/* Icon */}
                <div className="relative z-10">
                  <Icon className={cn(
                    "h-5 w-5 transition-transform duration-200",
                    isActive && "scale-110"
                  )} />
                </div>
                
                {/* Label */}
                <span className={cn(
                  "text-[10px] font-medium relative z-10 transition-all duration-200",
                  isActive && "font-semibold"
                )}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
