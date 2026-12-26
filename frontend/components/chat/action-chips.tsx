"use client";

import { Button } from "@/components/ui/button";

interface ActionChipsProps {
  uiHints: string[];
  onActionClick: (action: string) => void;
  actions?: string[];
}

export function ActionChips({ uiHints, onActionClick, actions = [] }: ActionChipsProps) {
  const hasActionChips = uiHints.includes("ACTION_CHIPS");

  if (!hasActionChips && actions.length === 0) return null;

  // If no actions provided, show default quick actions
  const displayActions = actions.length > 0 ? actions : [
    "Use my location",
    "Enter postal code",
    "Show nearby clinics"
  ];

  return (
    <div className="flex flex-wrap gap-2.5">
      {displayActions.map((action: string, index: number) => (
        <Button
          key={index}
          variant="outline"
          size="sm"
          onClick={() => onActionClick(action)}
          className="text-xs sm:text-sm rounded-2xl px-4 py-2 bg-white/80 dark:bg-[rgba(28,28,30,0.8)] backdrop-blur-xl border border-white/40 dark:border-white/15 hover:bg-white/90 dark:hover:bg-[rgba(28,28,30,0.9)] shadow-md hover:shadow-lg transition-all duration-200 hover:scale-105"
        >
          {action}
        </Button>
      ))}
    </div>
  );
}
