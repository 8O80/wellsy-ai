"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ConfirmAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  clinicName: string;
  date: string;
  time: string;
  loading?: boolean;
}

export function ConfirmAppointmentModal({
  open,
  onClose,
  onConfirm,
  clinicName,
  date,
  time,
  loading = false,
}: ConfirmAppointmentModalProps) {
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Appointment</DialogTitle>
          <DialogDescription>
            Please review your appointment details before confirming.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Clinic</p>
            <p className="text-base">{clinicName}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Date</p>
            <p className="text-base">{formatDate(date)}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Time</p>
            <p className="text-base">{time}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={loading}>
            {loading ? "Confirming..." : "Confirm Appointment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
