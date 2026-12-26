import { Profile } from '../../db/Profile';

export const updateMemoryTool = async (args: {
  userId: string;
  sessionSummary: string;
}): Promise<{ success: boolean }> => {
  const { userId, sessionSummary } = args;

  // Update or create profile with memory summary
  await Profile.findOneAndUpdate(
    { userId },
    {
      $set: {
        memorySummary: sessionSummary,
      },
    },
    { upsert: true }
  );

  return { success: true };
};
