import * as React from 'react';
import { cn } from './utils';

type Align = 'left' | 'center' | 'right';

function alignClass(align?: Align) {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table data-slot="table" className={cn('w-full border-collapse text-sm', className)} {...props} />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return <thead data-slot="table-header" className={cn('bg-surface-2', className)} {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" className={cn(className)} {...props} />;
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn('border-b border-border last:border-b-0 hover:bg-surface-2/60 transition-colors cursor-pointer', className)}
      {...props}
    />
  );
}

function TableHead({ className, align, ...props }: React.ComponentProps<'th'> & { align?: Align }) {
  return (
    <th
      data-slot="table-head"
      className={cn('h-11 px-4 text-[11px] font-medium uppercase tracking-wider text-text-muted whitespace-nowrap', alignClass(align), className)}
      {...props}
    />
  );
}

function TableCell({ className, align, ...props }: React.ComponentProps<'td'> & { align?: Align }) {
  return (
    <td
      data-slot="table-cell"
      className={cn('px-4 py-3 align-middle whitespace-nowrap', alignClass(align), className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return <tfoot data-slot="table-footer" className={cn(className)} {...props} />;
}

function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return <caption data-slot="table-caption" className={cn('mt-4 text-sm text-text-secondary', className)} {...props} />;
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
