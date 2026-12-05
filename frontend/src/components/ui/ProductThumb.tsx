import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { resolveMediaUrl } from "../../services/apiClient";
import Icon from "./Icon";

interface ProductThumbProps {
  src?: string | null;
  alt: string;
  size?: "sm" | "md" | "lg";
  showPlaceholder?: boolean;
  expandable?: boolean;
  className?: string;
}

const sizeClasses: Record<NonNullable<ProductThumbProps["size"]>, string> = {
  sm: "h-10 w-10 rounded-[10px]",
  md: "h-12 w-12 rounded-[12px]",
  lg: "h-16 w-16 rounded-[14px]",
};

/** Thumbnail foto produk dengan fallback aman dan lightbox opsional saat diklik. */
export default function ProductThumb({
  src,
  alt,
  size = "md",
  showPlaceholder = false,
  expandable = false,
  className = "",
}: ProductThumbProps) {
  const resolved = resolveMediaUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const hasImage = Boolean(resolved && failedSrc !== resolved);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!hasImage) {
    if (!showPlaceholder) return null;
    return (
      <div
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center border border-border bg-surface-low text-text-muted ${sizeClasses[size]} ${className}`}
      >
        <Icon name="package" size={size === "sm" ? 16 : 20} />
      </div>
    );
  }

  const imageEl = (
    <img
      src={resolved!}
      alt={alt}
      loading="lazy"
      onError={() => {
        setFailedSrc(resolved);
        setOpen(false);
      }}
      className={`shrink-0 border border-border bg-surface-low object-cover ${sizeClasses[size]} ${
        expandable ? "transition-transform duration-200 group-hover:scale-105" : ""
      } ${className}`}
    />
  );

  if (!expandable) return imageEl;

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
        aria-label={`Lihat foto ${alt}`}
        title="Klik untuk memperbesar foto"
        className="group relative shrink-0 cursor-zoom-in rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {imageEl}
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Foto produk ${alt}`}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
          >
            <div
              onClick={(event) => event.stopPropagation()}
              className="relative flex max-h-[90svh] max-w-[92vw] flex-col items-center gap-3"
            >
              <button
                type="button"
                aria-label="Tutup foto"
                onClick={() => setOpen(false)}
                className="self-end flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
              >
                <Icon name="close" size={18} />
              </button>
              <img
                src={resolved!}
                alt={alt}
                className="max-h-[78svh] max-w-[90vw] rounded-[18px] bg-surface object-contain shadow-2xl"
              />
              <p className="rounded-full bg-black/55 px-3.5 py-1 text-xs font-medium text-white">
                {alt}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
