import { TimeSlot } from './getAvailability';

export interface RankedSlot extends TimeSlot {
  score: number;
}

export const rankSlots = (slots: TimeSlot[], preferences?: {
  preferMorning?: boolean;
  preferAfternoon?: boolean;
  preferWeekday?: boolean;
}): RankedSlot[] => {
  const now = new Date();
  const ranked: RankedSlot[] = slots.map((slot) => {
    let score = 100;

    // Prefer slots in the future
    if (slot.startTime < now) {
      score -= 1000; // Heavily penalize past slots
    }

    // Prefer closer dates
    const daysUntil = Math.floor(
      (slot.startTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
    score -= daysUntil * 2; // Slight penalty for further dates

    // Morning preference
    if (preferences?.preferMorning) {
      const hour = slot.startTime.getHours();
      if (hour >= 9 && hour < 12) {
        score += 20;
      } else if (hour >= 12 && hour < 14) {
        score += 10;
      }
    }

    // Afternoon preference
    if (preferences?.preferAfternoon) {
      const hour = slot.startTime.getHours();
      if (hour >= 14 && hour < 17) {
        score += 20;
      }
    }

    // Weekday preference
    if (preferences?.preferWeekday) {
      const dayOfWeek = slot.startTime.getDay();
      if (dayOfWeek >= 1 && dayOfWeek <= 5) {
        score += 10;
      }
    }

    return {
      ...slot,
      score,
    };
  });

  // Sort by score (highest first)
  return ranked.sort((a, b) => b.score - a.score);
};
