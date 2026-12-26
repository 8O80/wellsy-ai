"use client";

export function TypingIndicator() {
  return (
    <div className="flex gap-2 items-center mb-4">
      <div className="bg-white/90 dark:bg-[rgba(28,28,30,0.9)] backdrop-blur-xl rounded-3xl px-5 py-3 border border-white/40 dark:border-white/15 shadow-lg dark:shadow-black/30">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 bg-blue-500 dark:bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
          <div className="w-2.5 h-2.5 bg-blue-500 dark:bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
          <div className="w-2.5 h-2.5 bg-blue-500 dark:bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
      </div>
    </div>
  );
}
