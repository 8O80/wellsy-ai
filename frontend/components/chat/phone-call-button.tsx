"use client";

import { Button } from "@/components/ui/button";
import { Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

interface PhoneCallButtonProps {
  className?: string;
}

export function PhoneCallButton({ className }: PhoneCallButtonProps) {
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch the Twilio phone number from backend
    const fetchPhoneNumber = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const cleanUrl = apiUrl.replace(/\/+$/, '');
        const response = await fetch(`${cleanUrl}/phone/number`);
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.phoneNumber) {
            setPhoneNumber(data.phoneNumber);
          }
        }
      } catch (error) {
        console.error("Failed to fetch phone number:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPhoneNumber();
  }, []);

  const handlePhoneCall = () => {
    if (phoneNumber) {
      // Format phone number for tel: link (remove + and spaces, keep only digits)
      const formattedNumber = phoneNumber.replace(/[\s\+\(\)\-]/g, '');
      // Use tel: protocol to open phone dialer
      window.location.href = `tel:${formattedNumber}`;
    }
  };

  // Format phone number for display (e.g., +1 (555) 123-4567)
  const formatPhoneNumber = (num: string): string => {
    // Remove all non-digits
    const digits = num.replace(/\D/g, '');
    // Format as +1 (XXX) XXX-XXXX if it's a US number
    if (digits.length === 11 && digits.startsWith('1')) {
      return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
    } else if (digits.length === 10) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    return num; // Return as-is if can't format
  };

  if (loading || !phoneNumber) {
    return null; // Don't show button if phone number is not available
  }

  return (
    <Button
      onClick={handlePhoneCall}
      variant="outline"
      className={cn(
        "w-full sm:w-auto rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 h-auto",
        "bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700",
        "text-white border-green-400/30 shadow-md sm:shadow-lg hover:shadow-xl",
        "transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]",
        className
      )}
    >
      <Phone className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
      <span className="text-xs sm:text-sm font-medium">Call {formatPhoneNumber(phoneNumber)}</span>
    </Button>
  );
}
