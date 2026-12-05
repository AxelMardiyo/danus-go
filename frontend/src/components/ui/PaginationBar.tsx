import Button from "./Button";

interface PaginationBarProps {
  page: number;
  total: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
}

/** Kontrol paginasi minimalis dengan ukuran halaman default 20 baris. */
export default function PaginationBar({
  page,
  total,
  pageSize = 20,
  onPageChange,
  disabled = false,
}: PaginationBarProps) {
  if (total <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(total, safePage * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-2.5 text-xs text-text-muted">
      <span>
        Menampilkan <strong className="font-semibold text-text-primary">{start}–{end}</strong> dari{" "}
        <strong className="font-semibold text-text-primary">{total}</strong> data
      </span>

      {totalPages > 1 ? (
        <div className="inline-flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onPageChange(safePage - 1)}
            disabled={disabled || safePage <= 1}
          >
            Sebelumnya
          </Button>
          <span className="px-2 font-semibold text-text-primary tabular-nums">
            {safePage} / {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onPageChange(safePage + 1)}
            disabled={disabled || safePage >= totalPages}
          >
            Berikutnya
          </Button>
        </div>
      ) : null}
    </div>
  );
}
