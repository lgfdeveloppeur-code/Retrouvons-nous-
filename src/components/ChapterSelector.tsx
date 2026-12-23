import React from 'react';
import { CHAPTERS, type ChapterId } from '../game/deck';
import { toggleChapterSelection } from '../game/rules';

interface ChapterSelectorProps {
  selected: ChapterId[];
  onChange: (next: ChapterId[]) => void;
  disabled?: boolean;
}

export const ChapterSelector: React.FC<ChapterSelectorProps> = ({
  selected,
  onChange,
  disabled = false,
}) => {
  const totalSelectedCards = selected.length * 10;

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-[#1E1821]">
          Chapitres inclus dans cette partie
        </span>
        <span className="text-xs text-[#6A5F69] tabular-nums whitespace-nowrap">
          {selected.length} / 5 chapitres · {totalSelectedCards} cartes
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {CHAPTERS.map((ch) => {
          const isActive = selected.includes(ch.id);
          return (
            <button
              key={ch.id}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              onClick={() => onChange(toggleChapterSelection(selected, ch.id))}
              className={`text-left p-3.5 rounded-xl border transition-colors min-h-[44px] ${
                isActive
                  ? 'bg-[#F5ECEF] border-[#7C223D] text-[#1E1821]'
                  : 'bg-white border-[#E6DFD5] text-[#6A5F69] hover:border-[#7C223D]/40'
              } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <div className="text-xs font-mono tabular-nums text-[#7C223D] mb-1">
                0{ch.number}
              </div>
              <div className="text-sm font-medium leading-snug line-clamp-2">
                {ch.title}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
