/** Komponen skeleton loading untuk mencegah pergeseran layout (CLS). */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-[10px] bg-surface-low ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div aria-hidden="true" className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-3.5 w-1/2" />
        </div>
        <Skeleton className="h-7 w-16 rounded-lg" />
      </div>
      <div className="mt-4 space-y-2.5 rounded-xl bg-background p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-10 w-10 rounded-[10px]" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-20" />
            </div>
          </div>
          <Skeleton className="h-7 w-10 rounded-full" />
        </div>
      </div>
      <Skeleton className="mt-3 h-11 w-full rounded-[12px]" />
    </div>
  );
}

export function SkeletonTableRows({ cols = 6, rows = 5 }: { cols?: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr key={rowIdx} aria-hidden="true" className="border-t border-border">
          {Array.from({ length: cols }).map((__, colIdx) => (
            <td key={colIdx} className="px-4 py-3.5">
              <Skeleton className={`h-4 ${colIdx === 0 ? "w-28" : colIdx === cols - 1 ? "w-20" : "w-24"}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function SkeletonChart({ bars = 7 }: { bars?: number }) {
  const heights = ["h-16", "h-24", "h-20", "h-32", "h-28", "h-36", "h-24"];
  return (
    <div aria-hidden="true" className="mt-5 flex h-44 items-end gap-2.5 border-b border-border px-1 pb-2">
      {Array.from({ length: bars }).map((_, idx) => (
        <div key={idx} className="flex flex-1 flex-col items-center justify-end gap-1.5">
          <Skeleton className={`w-full max-w-[42px] rounded-t-[10px] ${heights[idx % heights.length]}`} />
          <Skeleton className="h-3 w-10" />
        </div>
      ))}
    </div>
  );
}
