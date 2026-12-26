"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { getMemorySummary } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

interface MemoryCardProps {
  memorySummary: string | null;
}

export function MemoryCard({ memorySummary: initialMemory }: MemoryCardProps) {
  const { toast } = useToast();
  const [memorySummary, setMemorySummary] = useState<string | null>(initialMemory);
  const [loading, setLoading] = useState(false);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const data = await getMemorySummary();
      setMemorySummary(data);
      toast({
        title: "Memory Updated",
        description: "Your memory summary has been refreshed.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to refresh memory",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="glass-card shadow-xl dark:shadow-black/40">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Memory Summary</CardTitle>
            <CardDescription>
              AI-generated summary of your health information and preferences
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {memorySummary ? (
            <div className="prose prose-sm max-w-none">
              <p className="text-sm whitespace-pre-wrap">{memorySummary}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No memory summary available yet. Start a conversation to generate one.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
