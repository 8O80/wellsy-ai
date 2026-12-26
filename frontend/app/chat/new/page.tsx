"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatShell } from "@/components/chat/chat-shell";
import { getUserProfile, createConversation } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function NewChatPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [userName, setUserName] = useState<string>("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Clear any existing conversation ID for new chat
    localStorage.removeItem("conversationId");

    // Create new conversation immediately
    const initializeChat = async () => {
      try {
        setLoading(true);
        // Create new conversation
        const conversation = await createConversation("web");
        const newConversationId = conversation.id;
        
        // Save to localStorage
        localStorage.setItem("conversationId", newConversationId);
        
        // Redirect immediately to /chat/[id]
        router.replace(`/chat/${newConversationId}`);
      } catch (error: any) {
        console.error("Error creating conversation:", error);
        toast({
          title: "Error",
          description: error.message || "Failed to create conversation",
          variant: "destructive",
        });
        // Redirect back to chat list on error
        router.push("/chat");
      } finally {
        setLoading(false);
      }
    };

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

    initializeChat();
    loadUserName();
  }, [router, toast]);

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
            onClick={() => router.push("/chat")}
            className="h-10 w-10 rounded-full bg-white/80 dark:bg-[rgba(28,28,30,0.8)] backdrop-blur-sm hover:bg-white/90 dark:hover:bg-[rgba(28,28,30,0.9)] border-0 shadow-sm"
          >
            <ArrowLeft className="h-5 w-5 text-black dark:text-white" />
          </Button>
        </div>

        {/* Show loading while creating conversation */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-purple-400 flex items-center justify-center mx-auto mb-4 animate-pulse">
                <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <p className="text-muted-foreground">Creating new chat...</p>
            </div>
          </div>
        ) : conversationId ? (
          <ChatShell 
            initialConversationId={conversationId} 
            userName={userName}
          />
        ) : null}
      </div>
    </div>
  );
}
