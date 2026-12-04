import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";

type AdminHeaderProps = {
  onMenuClick: () => void;
};

function AdminHeader({ onMenuClick }: AdminHeaderProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const initials =
    user?.nama
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((name) => name[0])
      .join("")
      .toUpperCase() || "A";

  return (
    <header className="sticky top-0 z-20 flex min-h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-4 md:px-8">
      {/* Left section */}
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Buka menu admin" onClick={onMenuClick} className="rounded-lg p-2 text-text-secondary transition hover:bg-surface-low md:hidden">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-6 w-6">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>

        <div>
          <p className="text-sm font-semibold text-brand">Administration</p>
          <p className="hidden text-xs text-text-muted sm:block">DanusGo Control Center</p>
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-3 md:gap-4">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-semibold text-text-primary">{user?.nama ?? "Administrator"}</p>
          <p className="text-xs text-text-muted">{user?.role ?? "ADMIN"}</p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-container text-sm font-bold text-brand" aria-label={`Pengguna ${user?.nama ?? "Administrator"}`}>
          {initials}
        </div>

        <button type="button" onClick={handleLogout} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text-secondary transition hover:bg-surface-low hover:text-brand sm:text-sm">
          Keluar
        </button>
      </div>
    </header>
  );
}

export default AdminHeader;
