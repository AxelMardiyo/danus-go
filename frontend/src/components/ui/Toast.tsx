import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Icon from "./Icon";
import { ToastContext, type ToastVariant } from "./toastContext";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

const VARIANT_STYLES: Record<ToastVariant, { box: string; icon: "checkCircle" | "close" | "clock" }> = {
  success: {
    box: "border-sage-text/20 bg-sage text-sage-text",
    icon: "checkCircle",
  },
  error: {
    box: "border-terracotta/30 bg-terracotta-container text-terracotta-text",
    icon: "close",
  },
  info: {
    box: "border-brand/20 bg-brand-container text-brand",
    icon: "clock",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
      const duration = variant === "error" ? 5000 : 3500;
      const timer = window.setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => window.clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Posisi toast di atas viewport pada mobile agar tidak menutupi sticky CTA bawah, dan kanan-atas pada desktop */}
      <div
        aria-label="Notifikasi"
        className="pointer-events-none fixed inset-x-4 top-4 z-[var(--z-toast)] mx-auto flex max-w-[420px] flex-col gap-2 md:inset-x-auto md:top-20 md:right-6 md:w-[360px]"
      >
        {toasts.map((toast) => {
          const style = VARIANT_STYLES[toast.variant];
          const isError = toast.variant === "error";
          return (
            <div
              key={toast.id}
              role={isError ? "alert" : "status"}
              aria-live={isError ? "assertive" : "polite"}
              className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3 py-2 shadow-[var(--shadow-elevated)] backdrop-blur ${style.box}`}
            >
              <Icon name={style.icon} size={16} className="shrink-0" />
              <p className="min-w-0 flex-1 text-xs font-medium leading-4 sm:text-sm sm:leading-5">{toast.message}</p>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => dismiss(toast.id)}
                className="-mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
