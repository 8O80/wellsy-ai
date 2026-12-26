"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  const isDark = theme === "dark";

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>
          Switch between light and dark mode
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {isDark ? (
              <Moon className="h-5 w-5 text-muted-foreground" />
            ) : (
              <Sun className="h-5 w-5 text-muted-foreground" />
            )}
            <Label htmlFor="theme-toggle" className="text-base font-medium">
              {isDark ? "Dark Mode" : "Light Mode"}
            </Label>
          </div>
          <Button
            id="theme-toggle"
            variant="outline"
            size="lg"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="gap-2"
          >
            {isDark ? (
              <>
                <Sun className="h-4 w-4" />
                Switch to Light
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" />
                Switch to Dark
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
