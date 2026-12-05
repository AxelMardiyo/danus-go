import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "outline" | "danger";
type ButtonSize = "xs" | "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand/90 active:bg-brand/80",
  secondary: "bg-brand-container text-brand hover:bg-brand-container/80",
  outline: "border border-border bg-surface text-text-primary hover:bg-surface-low",
  danger: "bg-terracotta text-white hover:bg-terracotta/90",
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: "h-8 gap-1.5 rounded-[10px] px-2.5 text-xs",
  sm: "h-9 gap-1.5 rounded-[10px] px-3 text-xs",
  md: "h-10 gap-2 rounded-[12px] px-4 text-sm",
  lg: "min-h-11 gap-2 rounded-[12px] px-5 text-sm",
};

function Button({ variant = "primary", size = "md", children, fullWidth = false, className = "", disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={[
        "inline-flex items-center justify-center",
        "font-semibold whitespace-nowrap",
        "transition-colors duration-200",
        "focus-visible:outline-2 focus-visible:outline-offset-2",
        "focus-visible:outline-brand",
        "disabled:pointer-events-none disabled:opacity-50",
        variantStyles[variant],
        sizeStyles[size],
        fullWidth ? "w-full" : "",
        className,
      ].join(" ")}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;
