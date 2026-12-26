"use client";

import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Home, MessageSquare, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { MobileBottomNav } from "./mobile-bottom-nav";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();

  const navItems = [
    { path: "/home", label: "Home", icon: Home },
    { path: "/chat", label: "Wellsy", icon: MessageSquare },
    { path: "/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Navigation Header - Desktop Only */}
      <header className="hidden sm:block sticky top-0 z-50 w-full border-b glass-nav bg-white/90 dark:bg-[rgba(28,28,30,0.85)] dark:backdrop-blur-2xl">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex h-14 sm:h-16 items-center justify-between">
            <div className="flex items-center">
              <h1 className="text-lg sm:text-xl font-semibold text-gray-800 dark:text-gray-100">Wellsy</h1>
            </div>
            <nav className="flex items-center gap-1 sm:gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path || 
                  (item.path === "/home" && (pathname === "/" || pathname === "/home"));
                return (
                  <Button
                    key={item.path}
                    variant={isActive ? "default" : "ghost"}
                    size="sm"
                    onClick={() => router.push(item.path)}
                    className={cn(
                      "flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm",
                      "h-9 sm:h-10 px-2 sm:px-4",
                      isActive && "bg-primary text-primary-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{item.label}</span>
                  </Button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 sm:pb-0">{children}</main>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />
    </div>
  );
}
