"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatShell } from "@/components/chat/chat-shell";
import { getUserProfile, getConversationMessages } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function ChatPageWithId() {
  const router = useRouter();
  const params = useParams();
  const conversationId = params.id as string;
  const [userName, setUserName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // Get user name
    const loadUserName = async () => {
      try {
        const profile = await getUserProfile();
        if (profile?.firstName) {
          setUserName(profile.firstName);
        } else if (profile?.lastName) {
          setUserName(profile.lastName);
        } else {
          setUserName("there");
        }
      } catch (error) {
        setUserName("there");
      }
    };
    loadUserName();
  }, []);

  // Load messages when conversation ID is available
  useEffect(() => {
    if (conversationId) {
      const loadMessages = async () => {
        try {
          setLoading(true);
          const messages = await getConversationMessages(conversationId);
          // Messages will be loaded by ChatShell component
          localStorage.setItem("conversationId", conversationId);
        } catch (error: any) {
          console.error("Error loading messages:", error);
          toast({
            title: "Error",
            description: error.message || "Failed to load conversation. You may not have access to this conversation.",
            variant: "destructive",
          });
          // Redirect to home if conversation not found or access denied
          if (error.message?.includes("not found") || error.message?.includes("Access denied")) {
            router.push("/chat");
          }
        } finally {
          setLoading(false);
        }
      };
      loadMessages();
    }
  }, [conversationId, router, toast]);

  return (
    <div className="h-screen flex flex-col relative overflow-hidden bg-white dark:bg-black">
      {/* Background Image - Light Mode */}
      <div 
        className="absolute inset-0 z-0 dark:hidden"
        style={{
          backgroundImage: "url('/background.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
      
      {/* Background Image - Dark Mode */}
      <div 
        className="absolute inset-0 z-0 hidden dark:block"
        style={{
          backgroundImage: "url('/darkBackGround.webp')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
      
      {/* Content */}
      <div className="relative z-10 flex flex-col h-full">
        {/* Header with Back Button */}
        <div className="pt-4 sm:pt-6 px-4 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push("/home")}
            className="h-10 w-10 rounded-full bg-white/80 dark:bg-[rgba(28,28,30,0.8)] backdrop-blur-sm hover:bg-white/90 dark:hover:bg-[rgba(28,28,30,0.9)] border-0 shadow-sm"
          >
            <ArrowLeft className="h-5 w-5 text-black dark:text-white" />
          </Button>
        </div>

        {/* Chat Shell */}
        {!loading && (
          <ChatShell 
            initialConversationId={conversationId} 
            userName={userName}
          />
        )}
        {loading && (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-muted-foreground">Loading conversation...</p>
          </div>
        )}
      </div>
    </div>
  );
}
