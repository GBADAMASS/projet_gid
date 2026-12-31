import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-gradient-to-r from-action to-action-hover text-white hover:from-action-700 hover:to-action-800 shadow-lg shadow-action/20 hover:shadow-action/40 transition-all duration-200 hover:-translate-y-0.5',
  secondary: 'border border-line-strong bg-white text-ink hover:bg-surface-muted hover:shadow-md transition-all duration-200',
  ghost: 'text-ink-muted hover:bg-surface-muted hover:text-ink hover:shadow-sm transition-all duration-200',
  danger: 'bg-gradient-to-r from-danger to-danger-ink text-white hover:from-danger-700 hover:to-danger-800 shadow-lg shadow-danger/20 hover:shadow-danger/40 transition-all duration-200 hover:-translate-y-0.5',
  success: 'bg-gradient-to-r from-success to-success-ink text-white hover:from-success-700 hover:to-success-800 shadow-lg shadow-success/20 hover:shadow-success/40 transition-all duration-200 hover:-translate-y-0.5',
};
const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-base gap-2',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }, ref) => (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action/40 disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant], sizes[size], block && 'w-full', className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';
