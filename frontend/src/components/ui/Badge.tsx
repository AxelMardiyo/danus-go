import type { HTMLAttributes, ReactNode } from "react";

type BadgeVariant = "success" | "warning" | "danger" | "info" | "neutral";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children: ReactNode;
}

const variantStyles: Record<BadgeVariant, string> = {
  success: "bg-sage text-brand",
  warning: "bg-mustard-container text-mustard-text",
  danger: "bg-terracotta-container text-terracotta-text",
  info: "bg-brand-container text-brand",
  neutral: "bg-surface-low text-text-secondary",
};

function Badge({ variant = "neutral", children, className = "", ...props }: BadgeProps) {
  return (
    <span className={["inline-flex items-center justify-center", "rounded-full px-3 py-1", "text-xs font-semibold leading-5", "whitespace-nowrap", variantStyles[variant], className].join(" ")} {...props}>
      {children}
    </span>
  );
}

export default Badge;
