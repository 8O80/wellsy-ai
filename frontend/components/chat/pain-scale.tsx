"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface PainScaleProps {
  onSelect: (level: number) => void;
}

export function PainScale({ onSelect }: PainScaleProps) {
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);

  const handleSelect = (level: number) => {
    setSelectedLevel(level);
    onSelect(level);
  };

  const getColor = (level: number): string => {
    if (level <= 3) return "bg-green-500";
    if (level <= 5) return "bg-yellow-500";
    if (level <= 7) return "bg-orange-500";
    return "bg-red-500";
  };

  const getLabel = (level: number): string => {
    if (level === 1) return "Mild";
    if (level <= 3) return "Low";
    if (level <= 5) return "Moderate";
    if (level <= 7) return "Severe";
    if (level <= 9) return "Very Severe";
    return "Extreme";
  };

  return (
    <Card className="bg-white/90 dark:bg-[rgba(28,28,30,0.9)] rounded-3xl p-6 border border-white/40 dark:border-white/15 shadow-xl backdrop-blur-2xl dark:shadow-black/30">
      <CardContent className="p-0">
        <div className="space-y-4">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-1">
              Rate Your Pain Level
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Select a number from 1 to 10
            </p>
          </div>

          {/* Visual Bar */}
          <div className="relative">
            <div className="flex items-center gap-1 h-12 bg-gray-100 dark:bg-gray-800 rounded-2xl p-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => {
                const isSelected = selectedLevel === level;
                const isHovered = hoveredLevel === level;
                const color = getColor(level);
                
                return (
                  <button
                    key={level}
                    onClick={() => handleSelect(level)}
                    onMouseEnter={() => setHoveredLevel(level)}
                    onMouseLeave={() => setHoveredLevel(null)}
                    className={`
                      flex-1 h-full rounded-xl transition-all duration-200
                      ${color}
                      ${isSelected ? 'ring-4 ring-blue-400 ring-offset-2 scale-110 z-10' : ''}
                      ${isHovered && !isSelected ? 'opacity-80 scale-105' : ''}
                      ${!isSelected && !isHovered ? 'opacity-60 hover:opacity-80' : ''}
                      flex items-center justify-center text-white font-bold text-sm
                      shadow-md hover:shadow-lg
                    `}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Level Display */}
          {selectedLevel && (
            <div className="text-center pt-2">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-200 dark:border-blue-800">
                <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {selectedLevel}
                </span>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  / 10
                </span>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 ml-2">
                  {getLabel(selectedLevel)}
                </span>
              </div>
            </div>
          )}

          {/* Number Buttons */}
          <div className="grid grid-cols-5 gap-2 pt-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => (
              <Button
                key={level}
                onClick={() => handleSelect(level)}
                variant={selectedLevel === level ? "default" : "outline"}
                size="sm"
                className={`
                  rounded-xl font-semibold
                  ${selectedLevel === level 
                    ? 'bg-blue-500 hover:bg-blue-600 text-white' 
                    : 'bg-white/80 dark:bg-[rgba(28,28,30,0.8)] hover:bg-white/90 dark:hover:bg-[rgba(28,28,30,0.9)]'
                  }
                `}
              >
                {level}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
