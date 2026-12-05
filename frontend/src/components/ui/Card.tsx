import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: "none" | "sm" | "md" | "lg";
  shadow?: boolean;
}

const paddingStyles = {
  none: "",
  sm: "p-3",
  md: "p-4 md:p-5",
  lg: "p-5 md:p-6",
};

function Card({ children, padding = "md", shadow = true, className = "", ...props }: CardProps) {
  return (
    <div className={["rounded-[20px] border border-border bg-surface", paddingStyles[padding], shadow ? "shadow-[var(--shadow-card)]" : "", className].join(" ")} {...props}>
      {children}
    </div>
  );
}

export default Card;
