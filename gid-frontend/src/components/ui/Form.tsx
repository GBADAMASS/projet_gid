import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export function Field({ label, hint, error, required, children, className }: {
  label: string; hint?: ReactNode; error?: ReactNode; required?: boolean; children: ReactNode; className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      {children}
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : hint && <p className="mt-1 text-xs text-ink-subtle">{hint}</p>}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  ({ className, invalid, ...rest }, ref) => (
    <input ref={ref} className={cn(
      'input transition-all duration-200',
      'focus:shadow-glow focus:ring-2 focus:ring-action/20',
      invalid && 'border-danger focus:border-danger focus:ring-danger/20 focus:shadow-glowDanger',
      className
    )} {...rest} />
  ),
);
Input.displayName = 'Input';

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn('input appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', className)}
    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748B' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
    {...rest}>{children}</select>;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('input h-auto min-h-[88px] py-2.5', className)} {...rest} />;
}

/** Champ téléphone avec indicatif pays verrouillé. */
export const PhoneInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { dialCode: string; invalid?: boolean }>(
  ({ dialCode, className, invalid, ...rest }, ref) => (
    <div className="flex">
      <span className="inline-flex h-11 items-center rounded-l-lg border border-r-0 border-line-strong bg-gradient-to-r from-surface-muted to-surface-muted/50 px-3 text-sm font-medium text-ink-muted num shadow-sm">{dialCode}</span>
      <input ref={ref} type="tel" inputMode="tel" className={cn(
        'input rounded-l-none num transition-all duration-200',
        'focus:shadow-glow focus:ring-2 focus:ring-action/20',
        invalid && 'border-danger focus:border-danger focus:ring-danger/20 focus:shadow-glowDanger',
        className
      )} {...rest} />
    </div>
  ),
);
PhoneInput.displayName = 'PhoneInput';
