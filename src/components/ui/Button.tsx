import Link from "next/link";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "success";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  href?: string;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-afc-gold text-afc-black hover:bg-afc-gold-hot shadow-[0_4px_20px_var(--afc-gold-glow)] border border-afc-gold-dark/40 font-bold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_28px_var(--afc-gold-glow)]",
  secondary:
    "bg-afc-panel text-afc-white border border-afc-border-grey hover:bg-afc-panel-2 hover:border-afc-gold/25 transition-all duration-200 hover:-translate-y-0.5",
  ghost:
    "bg-transparent text-afc-soft-grey hover:bg-white/5 hover:text-afc-white border border-transparent",
  danger:
    "bg-afc-red-dark text-afc-white hover:bg-afc-red border border-afc-red/50",
  success:
    "bg-afc-green-dark text-afc-white hover:bg-afc-green border border-afc-green/40 shadow-[0_4px_20px_var(--afc-green-glow)]",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3 py-1.5 text-sm",
  md: "min-h-[44px] px-4 py-2.5 text-sm",
  lg: "min-h-[48px] px-6 py-3 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  className = "",
  disabled,
  children,
  href,
  type = "button",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const classes = `inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? "w-full" : ""} ${className}`;
  const content = (
    <>
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden
        />
      ) : null}
      {children}
    </>
  );

  if (href) {
    if (isDisabled) {
      return (
        <span className={`${classes} cursor-not-allowed opacity-50`} aria-disabled="true">
          {content}
        </span>
      );
    }

    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={isDisabled}
      aria-busy={loading}
      {...props}
    >
      {content}
    </button>
  );
}
