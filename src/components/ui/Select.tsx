'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export type SelectTone = 'neutral' | 'amber' | 'emerald' | 'blue' | 'purple' | 'rose';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  tone?: SelectTone;
  badge?: ReactNode;
  icon?: ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  menuClassName?: string;
  id?: string;
  name?: string;
  'aria-label'?: string;
}

const TONE_DOTS: Record<SelectTone, string> = {
  purple: 'bg-primary',
  emerald: 'bg-success',
  blue: 'bg-primary',
  amber: 'bg-warning',
  rose: 'bg-destructive',
  neutral: 'bg-muted-foreground',
};

const SIZE_TRIGGER = {
  sm: 'py-1.5 px-3 text-xs rounded-xl min-h-[34px]',
  md: 'py-2 px-3.5 text-xs sm:text-sm rounded-xl min-h-[42px]',
  lg: 'py-2.5 px-4 text-sm rounded-xl min-h-[46px]',
};

/** Dropdown with tone dots, badges and descriptions per option, backed by a native select for forms. */
export function Select<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = 'Chọn một mục…',
  disabled = false,
  size = 'md',
  className = '',
  menuClassName = '',
  id,
  name,
  'aria-label': ariaLabel,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  const selectedOption = options.find((o) => o.value === value);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (!containerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // The menu lives in a portal with fixed position, so a card with overflow hidden or a scrolling table never clips it.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const trigger = containerRef.current?.getBoundingClientRect();
      if (!trigger) return;
      const menu = menuRef.current;
      const width = Math.max(trigger.width, 170, menu?.scrollWidth ?? 0);
      const height = menu?.offsetHeight ?? 0;
      const below = window.innerHeight - trigger.bottom;
      const up = height > below - 8 && trigger.top > below;
      const left = Math.max(8, Math.min(trigger.left, window.innerWidth - width - 8));
      setMenuStyle({
        position: 'fixed',
        left,
        minWidth: trigger.width,
        maxWidth: 'min(22rem, calc(100vw - 16px))',
        ...(up ? { bottom: window.innerHeight - trigger.top + 6 } : { top: trigger.bottom + 6 }),
      });
    };
    place();
    const frame = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  const handleSelect = (val: T) => {
    onChange(val);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* Hidden native select for accessibility and form integration */}
      <select
        id={id}
        name={name}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Styled Trigger Button */}
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-label={ariaLabel ?? selectedOption?.label}
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2.5 transition-all text-left font-medium select-none cursor-pointer border ${
          SIZE_TRIGGER[size]
        } ${
          disabled
            ? 'opacity-60 cursor-not-allowed bg-muted border-border text-muted-foreground'
            : open
            ? 'bg-card border-action shadow-md ring-2 ring-action/20 text-foreground'
            : 'bg-card hover:bg-muted/60 border-border hover:border-action/40 text-foreground'
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          {selectedOption?.tone && (
            <span className={`w-2 h-2 rounded-full shrink-0 ${TONE_DOTS[selectedOption.tone]}`} />
          )}
          {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 shrink-0 ${
            open ? 'rotate-180 text-action' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Floating Menu Popover */}
      {open && createPortal(
        <div
          ref={menuRef}
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          // Inside a dialog the body takes no pointer events: the menu, drawn on the body, takes them back.
          style={{ ...menuStyle, pointerEvents: 'auto' }}
          className={`w-max min-w-[170px] z-[60] rounded-xl border border-border bg-card backdrop-blur-md shadow-xl shadow-black/20 dark:shadow-black/40 py-1.5 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150 ${menuClassName}`}
        >
          <div className="max-h-60 overflow-y-auto space-y-0.5 px-1 scrollbar-thin">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onClick={() => !opt.disabled && handleSelect(opt.value)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-lg transition-colors text-left cursor-pointer ${
                    opt.disabled
                      ? 'opacity-40 cursor-not-allowed text-muted-foreground'
                      : isSelected
                      ? 'bg-action/10 text-action-strong dark:text-white font-semibold'
                      : 'text-secondary-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    {opt.tone && (
                      <span className={`w-2 h-2 rounded-full shrink-0 ${TONE_DOTS[opt.tone]}`} />
                    )}
                    {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                    <span className="truncate">{opt.label}</span>
                  </span>

                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-action shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
