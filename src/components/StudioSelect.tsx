import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface StudioSelectOption<T extends string> {
  value: T;
  label: string;
  sublabel?: string;
}

interface StudioSelectProps<T extends string> {
  value: T;
  options: StudioSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  prefix?: string;
  align?: 'up' | 'down';
  compact?: boolean;
  title?: string;
}

/**
 * Tactile machined-aluminum hardware selector replacing raw OS <select> controls.
 * Supports keyboard navigation (ArrowUp/ArrowDown/Enter/Escape) and WCAG listbox ARIA.
 */
export function StudioSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  prefix,
  align = 'down',
  compact = false,
  title,
}: StudioSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const stepSelection = (delta: -1 | 1) => {
    const idx = options.findIndex((o) => o.value === value);
    const nextIdx = (idx + delta + options.length) % options.length;
    onChange(options[nextIdx].value);
  };

  return (
    <div
      ref={rootRef}
      className={`studio-select ${open ? 'open' : ''} ${compact ? 'compact' : ''}`}
    >
      <button
        ref={triggerRef}
        type="button"
        className="studio-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        title={title}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!open) setOpen(true);
            else stepSelection(1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) setOpen(true);
            else stepSelection(-1);
          }
        }}
      >
        {prefix && <span className="studio-select-prefix">{prefix}</span>}
        <span className="studio-select-value">{selected?.label ?? value}</span>
        <ChevronDown
          size={12}
          className={`studio-select-caret ${open ? 'rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`studio-select-menu ${align === 'up' ? 'align-up' : 'align-down'}`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`studio-select-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <span className={`studio-select-led ${isSelected ? 'lit' : ''}`} aria-hidden="true" />
                <span className="studio-select-option-body">
                  <strong>{opt.label}</strong>
                  {opt.sublabel && <small>{opt.sublabel}</small>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
