import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './utils';

const badgeVariants = cva('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium', {
  variants: {
    variant: {
      new: 'bg-[var(--status-new-bg)] text-[var(--status-new-text)]',
      progress: 'bg-[var(--status-progress-bg)] text-[var(--status-progress-text)]',
      done: 'bg-[var(--status-done-bg)] text-[var(--status-done-text)]',
      closed: 'bg-[var(--status-done-bg)] text-[var(--status-done-text)]',
      cancelled: 'bg-[var(--status-cancelled-bg)] text-[var(--status-cancelled-text)]',
      draft: 'bg-[var(--status-draft-bg)] text-[var(--status-draft-text)]',
      vinyl: 'bg-[var(--vinyl-badge-bg)] text-[var(--vinyl-text)]',
      ppf: 'bg-[var(--ppf-badge-bg)] text-[var(--ppf-text)]',
      default: 'bg-surface-2 text-text-secondary',
      secondary: 'bg-surface-2 text-text-secondary',
      destructive: 'bg-red-100 text-red-700',
      outline: 'border border-border bg-surface text-text-secondary',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

const Badge = React.forwardRef<
  HTMLSpanElement,
  React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }
>(({ className, variant, asChild = false, ...props }, ref) => {
  if (asChild) {
    return (
      <Slot
        ref={ref as any}
        data-slot="badge"
        className={cn(badgeVariants({ variant: variant as any }), className)}
        {...props}
      />
    );
  }

  return (
    <span
      ref={ref}
      data-slot="badge"
      className={cn(badgeVariants({ variant: variant as any }), className)}
      {...props}
    />
  );
});

Badge.displayName = 'Badge';

export { Badge, badgeVariants };
