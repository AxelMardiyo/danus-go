import { useEffect, useState, type FormEvent } from "react";
import Button from "./Button";
import Icon from "./Icon";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "primary" | "danger";
  busy?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
  inputType?: "text" | "number" | "time";
  initialValue?: string;
  min?: number;
  requiredMessage?: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}

/**
 * Dialog konfirmasi/input terpadu pengganti window.confirm() dan window.prompt().
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Ya, lanjutkan",
  cancelLabel = "Batal",
  variant = "primary",
  busy = false,
  inputLabel,
  inputPlaceholder,
  inputType = "text",
  initialValue = "",
  min,
  requiredMessage = "Isian wajib diisi.",
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (inputLabel) {
      const trimmed = value.trim();
      if (!trimmed) {
        setLocalError(requiredMessage);
        return;
      }
      if (inputType === "number" && min !== undefined && Number(trimmed) < min) {
        setLocalError(`Nilai minimal adalah ${min}.`);
        return;
      }
    }
    setLocalError("");
    onConfirm(value.trim());
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-brand/40 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90svh] w-full max-w-[400px] overflow-y-auto rounded-[24px] border border-border bg-surface p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="confirm-dialog-title" className="font-[Poppins] text-lg font-semibold text-brand">
            {title}
          </h2>
          <button
            type="button"
            disabled={busy}
            aria-label="Tutup dialog"
            onClick={onCancel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {description ? (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-text-secondary">
            {description}
          </p>
        ) : null}

        {inputLabel ? (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-xs font-semibold text-text-secondary">
              {inputLabel}
            </span>
            <input
              autoFocus
              type={inputType}
              min={min}
              value={value}
              placeholder={inputPlaceholder}
              disabled={busy}
              onChange={(e) => {
                setValue(e.target.value);
                if (localError) setLocalError("");
              }}
              className="min-h-12 w-full rounded-[12px] border border-border bg-background px-3.5 text-[15px] text-text-primary outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
            />
          </label>
        ) : null}

        {localError ? (
          <p
            role="alert"
            className="mt-3 rounded-[12px] bg-terracotta-container p-3 text-xs font-medium text-terracotta-text"
          >
            {localError}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="outline" size="md" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            variant={variant === "danger" ? "danger" : "primary"}
            size="md"
            disabled={busy}
          >
            {busy ? "Memproses…" : confirmLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
