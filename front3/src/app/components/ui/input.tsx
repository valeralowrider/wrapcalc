import * as React from 'react';
import { cn } from './utils';

interface InputProps extends React.ComponentProps<'input'> {
  label?: string;
  suffix?: string;
  containerClassName?: string;
}

function Input({ className, type, label, suffix, containerClassName, ...props }: InputProps) {
  if (label || suffix) {
    return (
      <div className={cn('space-y-1.5', containerClassName)}>
        {label ? <label className="text-sm text-text-secondary">{label}</label> : null}
        <div className="relative">
          <input
            type={type}
            data-slot="input"
            className={cn(
              'h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-border-strong',
              suffix ? 'pr-9' : '',
              className
            )}
            {...props}
          />
          {suffix ? <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">{suffix}</span> : null}
        </div>
      </div>
    );
  }

  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-border-strong',
        className
      )}
      {...props}
    />
  );
}

export { Input };
