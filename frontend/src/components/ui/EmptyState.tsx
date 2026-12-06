import type { ReactNode } from "react";
import Icon, { type IconName } from "./Icon";

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

/** Tampilan kondisi kosong yang konsisten dan ramah pengguna. */
export default function EmptyState({
  icon = "package",
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div className={`rounded-[20px] border border-border bg-surface px-5 py-8 text-center shadow-[var(--shadow-card)] ${className}`}>
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-low text-text-secondary">
        <Icon name={icon} size={22} />
      </div>
      <p className="mt-3 font-[Poppins] text-base font-semibold text-text-primary">{title}</p>
      {description ? <p className="mx-auto mt-1.5 max-w-md text-sm text-text-secondary">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
