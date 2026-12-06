import { useId, type SelectHTMLAttributes, type ReactNode } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

function Select({ label, hint, error, id, className = "", children, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = `${selectId}-hint`;
  const errorId = `${selectId}-error`;

  return (
    <div className="flex w-full flex-col gap-2">
      {label && (
        <label htmlFor={selectId} className="text-sm font-semibold text-text-primary">
          {label}
        </label>
      )}
      <select
        id={selectId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={[
          "min-h-11 w-full rounded-[12px] border bg-surface px-3.5 py-2.5",
          "text-base text-text-primary outline-none transition-colors duration-200 md:text-sm",
          "focus:border-brand focus:ring-2 focus:ring-brand-container",
          "disabled:cursor-not-allowed disabled:bg-surface-low disabled:opacity-60",
          error ? "border-terracotta" : "border-border hover:border-text-muted",
          className,
        ].join(" ")}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-terracotta-text">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="text-xs text-text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export default Select;
