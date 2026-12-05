import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Icon from "../ui/Icon";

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
        <button type="button" aria-label="Buka menu admin" onClick={onMenuClick} className="flex h-11 w-11 items-center justify-center rounded-[12px] text-text-secondary transition hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-brand md:hidden">
          <Icon name="menu" size={22} />
        </button>

        <div>
          <p className="text-sm font-semibold text-brand">Pusat Kendali Admin</p>
          <p className="hidden text-xs text-text-muted sm:block">DanusGo Control Center</p>
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-3 md:gap-4">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-semibold text-text-primary">{user?.nama ?? "Administrator"}</p>
          <p className="text-xs text-text-muted">{user?.role ?? "ADMIN"}</p>
        </div>

        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-container text-xs font-bold text-brand" aria-label={`Pengguna ${user?.nama ?? "Administrator"}`}>
          {initials}
        </div>

        <button type="button" onClick={handleLogout} className="h-9 rounded-[10px] border border-border px-3 text-xs font-semibold text-text-secondary transition hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand">
          Keluar
        </button>
      </div>
    </header>
  );
}

export default AdminHeader;
