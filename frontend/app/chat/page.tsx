"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MessageSquare, Plus, Clock, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAllConversations } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { DashboardLayout } from "@/components/dashboard/dashboard-layout";
import { cn } from "@/lib/utils";

interface Conversation {
  id: string;
  state: string;
  channel: string;
  createdAt: string;
  updatedAt: string;
  lastMessage: {
    text: string;
    role: string;
    timestamp: string;
  } | null;
  messageCount: number;
}

export default function ChatPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      setLoading(true);
      const data = await getAllConversations();
      setConversations(data);
    } catch (error: any) {
      console.error("Error loading conversations:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to load conversations",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleNewChat = () => {
    // Clear any existing conversation ID and navigate to new chat
    localStorage.removeItem("conversationId");
    router.push("/chat/new");
  };

  const handleConversationClick = (conversationId: string) => {
    router.push(`/chat/${conversationId}`);
  };

  const wellsyPhoneNumber = process.env.NEXT_PUBLIC_TWILIO_PHONE_NUMBER || "";

  const handleCallWellsy = () => {
    if (!wellsyPhoneNumber) return;
    const dialNumber = wellsyPhoneNumber.replace(/[^\d+]/g, "");
    window.location.href = `tel:${dialNumber}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return "Today";
    } else if (days === 1) {
      return "Yesterday";
    } else if (days < 7) {
      return `${days} days ago`;
    } else {
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen">
        <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-4xl">
          {/* Header */}
          <div className="flex items-center justify-between mb-6 sm:mb-8">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-800 dark:text-white mb-2">
                Wellsy Chats
              </h1>
              <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
                {conversations.length === 0
                  ? "Start a new conversation to get help"
                  : `${conversations.length} ${conversations.length === 1 ? "conversation" : "conversations"}`}
              </p>
            </div>
            <Button
              onClick={handleNewChat}
              className="h-11 sm:h-12 px-5 sm:px-6 rounded-2xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-semibold shadow-lg shadow-blue-300/40 hover:shadow-xl transition-all duration-300 hover:scale-105"
            >
              <Plus className="w-5 h-5 mr-2" />
              <span className="hidden sm:inline">New Chat</span>
              <span className="sm:hidden">New</span>
            </Button>
          </div>

          {/* Call Wellsy AI Section */}
          {wellsyPhoneNumber && (
            <Card className="mb-6 sm:mb-8 border-2 border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center flex-shrink-0 shadow-lg">
                      <Phone className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-white">
                        Call Wellsy AI
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                        Speak directly with Wellsy AI at {wellsyPhoneNumber}
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={handleCallWellsy}
                    className="h-11 sm:h-12 px-5 sm:px-6 rounded-xl bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105"
                  >
                    <Phone className="w-5 h-5 mr-2" />
                    <span>Call Now</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Conversations List */}
          {loading ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Loading conversations...</p>
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-blue-400 via-blue-500 to-purple-400 flex items-center justify-center mx-auto mb-6 shadow-lg">
                <MessageSquare className="w-10 h-10 sm:w-12 sm:h-12 text-white" />
              </div>
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-3">
                No conversations yet
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-md mx-auto">
                Start a new chat with Wellsy to get help with your health concerns, book appointments, and more.
              </p>
              <Button
                onClick={handleNewChat}
                className="h-12 px-8 rounded-2xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-semibold shadow-lg"
              >
                <Plus className="w-5 h-5 mr-2" />
                Start New Chat
              </Button>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {conversations.map((conversation) => (
                <Card
                  key={conversation.id}
                  onClick={() => handleConversationClick(conversation.id)}
                  className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-[1.01] border-2 hover:border-primary/50"
                >
                  <CardContent className="p-4 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-blue-400 to-purple-400 flex items-center justify-center flex-shrink-0">
                            <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-white truncate">
                              {conversation.lastMessage
                                ? conversation.lastMessage.text.substring(0, 50) + "..."
                                : "New conversation"}
                            </h3>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs sm:text-sm text-muted-foreground">
                                {conversation.messageCount} {conversation.messageCount === 1 ? "message" : "messages"}
                              </span>
                              <span className="text-xs text-muted-foreground">•</span>
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                <span className="text-xs sm:text-sm text-muted-foreground">
                                  {formatDate(conversation.updatedAt)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                        {conversation.lastMessage && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 line-clamp-2">
                            {conversation.lastMessage.text}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
