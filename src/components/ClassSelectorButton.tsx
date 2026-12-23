import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { CLASS_LEVELS, type ClassLevel } from '../types';

interface ClassSelectorButtonProps {
  value: ClassLevel;
  onChange: (cls: ClassLevel) => void;
  variant: 'dark' | 'parchment';
}

export function ClassSelectorButton({
  value,
  onChange,
  variant,
}: ClassSelectorButtonProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const isDark = variant === 'dark';

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Selected class: ${value}. Click to choose class from Class 5 to Class 12`}
        className={`inline-flex items-center justify-between gap-2.5 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
          isDark
            ? 'bg-[#241611] border-[#D4AF67]/45 text-[#F3E5C8] hover:border-[#D4AF67] hover:bg-[#321F17] min-w-[122px]'
            : 'bg-[#39251C] border-[#39251C] text-[#F3E5C8] hover:bg-[#4A3126] min-w-[132px]'
        }`}
      >
        <span>{value}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-150 ${
            isDark ? 'text-[#D4AF67]' : 'text-[#D4AF67]'
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose class from Class 5 to Class 12"
          className={`absolute left-0 mt-1.5 w-40 py-1 border shadow-2xl z-50 ${
            isDark
              ? 'bg-[#241611] border-[#D4AF67]/45 text-[#F3E5C8]'
              : 'bg-[#FAF3E3] border-[#39251C]/35 text-[#2B1B14]'
          }`}
        >
          {CLASS_LEVELS.map((cls) => {
            const selected = cls === value;
            return (
              <button
                key={cls}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(cls);
                  setOpen(false);
                }}
                className={`w-full px-3.5 py-2 text-xs font-semibold flex items-center justify-between text-left transition-colors cursor-pointer ${
                  isDark
                    ? selected
                      ? 'bg-[#D4AF67] text-[#1C120E]'
                      : 'text-[#F3E5C8]/90 hover:bg-[#39251C] hover:text-[#F3E5C8]'
                    : selected
                      ? 'bg-[#39251C] text-[#F3E5C8]'
                      : 'text-[#2B1B14] hover:bg-[#E9D7B2]'
                }`}
              >
                <span>{cls}</span>
                {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
