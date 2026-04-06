import * as React from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from './utils';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  label?: string;
  options: SelectOption[];
  value: string;
  onChange?: (e: { target: { value: string } }) => void;
  className?: string;
  disabled?: boolean;
  name?: string;
}

function Select({ label, options, value, onChange, className, disabled, name }: SelectProps) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  React.useEffect(() => {
    if (!open) return;

    const onDocClick = (event: MouseEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const onEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const handlePick = (nextValue: string) => {
    onChange?.({ target: { value: nextValue } });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="space-y-1.5">
      {label ? <label className="text-sm text-text-secondary">{label}</label> : null}

      <div className={cn('relative', className)}>
        <button
          type="button"
          name={name}
          disabled={disabled}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            'h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text-primary outline-none',
            'flex items-center justify-between transition-colors',
            'hover:bg-surface-2 focus:border-border-strong',
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          )}
        >
          <span className="truncate">{selected?.label ?? 'Выберите'}</span>
          <ChevronDown size={16} className={cn('text-text-muted transition-transform', open && 'rotate-180')} />
        </button>

        {open ? (
          <div className="absolute z-50 mt-1 w-full rounded-lg border border-border bg-surface overflow-hidden">
            <div className="max-h-60 overflow-y-auto p-1">
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handlePick(option.value)}
                    className={cn(
                      'h-9 w-full rounded-md px-2 text-sm text-left flex items-center justify-between transition-colors',
                      isSelected ? 'bg-surface-2 text-text-primary' : 'text-text-secondary hover:bg-surface-2 hover:text-text-primary'
                    )}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected ? <Check size={14} className="text-accent" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export { Select };
