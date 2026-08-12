import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'outline' | 'subtle' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

/**
 * The one button in the product (§29). The variants encode *priority*, not
 * taste: exactly one primary per screen (§30), secondary for supporting work,
 * subtle/ghost for everything that must stay out of the way. Green is
 * therefore rare on screen, which is what makes it read as "the action".
 *
 * Ink-on-mint is deliberate: white on #50D890 fails contrast, dark text on it
 * clears AA comfortably.
 */
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-primary text-ink shadow-[var(--shadow-xs)] hover:bg-primary-400 active:bg-primary-600 active:text-white',
  secondary: 'bg-secondary text-white shadow-[var(--shadow-xs)] hover:bg-secondary-600 active:bg-secondary-700',
  outline: 'border border-border bg-surface text-text hover:border-border-strong hover:bg-surface-muted',
  subtle: 'bg-ink-100 text-ink-800 hover:bg-ink-200',
  ghost: 'text-text-muted hover:bg-surface-muted hover:text-text',
  danger: 'bg-error text-white shadow-[var(--shadow-xs)] hover:brightness-110 active:brightness-95',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-9.5 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-base gap-2',
  icon: 'size-9.5 justify-center',
  'icon-sm': 'size-8 justify-center',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth,
    leadingIcon,
    trailingIcon,
    className,
    children,
    disabled,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      // A loading button stays focusable but announces its busy state, rather
      // than vanishing from the tab order mid-interaction.
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] font-medium',
        'transition-[background-color,color,border-color,box-shadow,transform] duration-[var(--duration-fast)]',
        '[transition-timing-function:var(--ease-out-soft)] active:scale-[0.985]',
        'disabled:pointer-events-none disabled:opacity-55',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden
          className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        leadingIcon && <span aria-hidden className="shrink-0 [&>svg]:size-4">{leadingIcon}</span>
      )}
      {children}
      {trailingIcon && !loading && (
        <span aria-hidden className="shrink-0 [&>svg]:size-4">{trailingIcon}</span>
      )}
    </button>
  );
});

/**
 * An icon-only control. `label` is required rather than optional — an
 * unlabelled icon button is invisible to a screen reader (§55).
 */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, 'children' | 'leadingIcon' | 'trailingIcon'> & {
    label: string;
    icon: ReactNode;
  }
>(function IconButton({ label, icon, variant = 'ghost', size = 'icon', ...props }, ref) {
  return (
    <Button ref={ref} variant={variant} size={size} aria-label={label} title={label} {...props}>
      <span aria-hidden className="[&>svg]:size-4.5">{icon}</span>
    </Button>
  );
});
