import { useId, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

function Input({ label, hint, error, id, className = "", ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex w-full flex-col gap-2">
      {label && (
        <label htmlFor={inputId} className="text-sm font-semibold text-text-primary">
          {label}
        </label>
      )}

      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={[
          "min-h-11 w-full rounded-[12px] border bg-surface px-3.5 py-2.5",
          "text-base text-text-primary placeholder:text-text-muted md:text-sm",
          "transition-colors duration-200",
          "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-container",
          "disabled:cursor-not-allowed disabled:bg-surface-low disabled:opacity-60",
          error ? "border-terracotta" : "border-border hover:border-text-muted",
          className,
        ].join(" ")}
        {...props}
      />

      {error && (
        <p id={errorId} className="text-xs text-terracotta" role="alert">
          {error}
        </p>
      )}

      {!error && hint && (
        <p id={hintId} className="text-xs text-text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export default Input;
