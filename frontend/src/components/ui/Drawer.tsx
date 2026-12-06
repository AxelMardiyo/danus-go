import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";

interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  side?: "bottom" | "right";
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Panel geser aksesibel: bottom-sheet di mobile (side="bottom") atau side-drawer di desktop (side="right").
 */
export default function Drawer({
  open,
  title,
  subtitle,
  side = "right",
  onClose,
  children,
  footer,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isBottom = side === "bottom";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`fixed inset-0 z-[var(--z-modal)] flex bg-brand/45 backdrop-blur-[2px] ${
        isBottom ? "items-end justify-center md:items-center md:p-4" : "justify-end"
      }`}
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`flex max-h-[88dvh] w-full flex-col overflow-hidden bg-surface shadow-[var(--shadow-elevated)] overscroll-contain ${
          isBottom
            ? "max-w-[480px] rounded-t-[24px] md:rounded-[24px]"
            : "h-full max-h-screen max-w-md border-l border-border"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-[Poppins] text-base font-semibold text-text-primary">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-text-secondary">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            aria-label={`Tutup ${title}`}
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-low text-text-secondary transition hover:bg-border/60 hover:text-text-primary"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div className="border-t border-border bg-surface px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
