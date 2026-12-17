import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Icon, { type IconName } from "../ui/Icon";

const menuItems: { label: string; path: string; icon: IconName }[] = [
  { label: "Ringkasan", path: "/admin/ringkasan", icon: "dashboard" },
  { label: "Pengajuan seller", path: "/admin/pengajuan", icon: "checkCircle" },
  { label: "Master data", path: "/admin/master", icon: "database" },
  { label: "Pengguna", path: "/admin/pengguna", icon: "users" },
  { label: "Persetujuan organisasi", path: "/admin/organisasi", icon: "building" },
  { label: "Moderasi stand", path: "/admin/stand", icon: "store" },
  { label: "Transaksi platform", path: "/admin/transaksi", icon: "receipt" },
  { label: "Pengaturan platform", path: "/admin/pengaturan", icon: "settings" },
  { label: "Analitik OLAP", path: "/admin/olap", icon: "chart" },
  { label: "Bukti Performa", path: "/admin/benchmark", icon: "bolt" },
];
type AdminSidebarProps = {
  isOpen: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onClose: () => void;
};

export default function AdminSidebar({
  isOpen,
  collapsed = false,
  onToggleCollapse,
  onClose,
}: AdminSidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    onClose();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {isOpen && <button type="button" aria-label="Tutup menu admin" onClick={onClose} className="fixed inset-0 z-[var(--z-nav)] bg-brand/40 md:hidden" />}
      <aside
        aria-label="Navigasi admin"
        className={[
          "fixed inset-y-0 left-0 z-[var(--z-drawer)] flex h-screen shrink-0 flex-col border-r border-border bg-surface transition-all duration-200 md:sticky md:top-0 md:z-auto md:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "w-[240px] md:w-[76px]" : "w-[240px]",
        ].join(" ")}
      >
        <div className={`flex items-center justify-between border-b border-border py-5 ${collapsed ? "px-4 md:justify-center md:px-2" : "px-5"}`}>
          <div className={`flex items-center gap-2.5 ${collapsed ? "md:hidden" : ""}`}>
            <img src="/logo-icon.png" alt="" className="h-9 w-9 shrink-0 object-contain" />
            <div className="min-w-0">
              <h1 className="font-[Poppins] text-xl font-semibold leading-6 text-brand">DanusGo</h1>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">Admin Center</p>
            </div>
          </div>
          {collapsed ? (
            <img
              src="/logo-icon.png"
              alt="DanusGo"
              className="hidden h-9 w-9 object-contain md:block"
            />
          ) : null}
          {onToggleCollapse ? (
            <button
              type="button"
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              onClick={onToggleCollapse}
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:bg-surface-low hover:text-brand md:inline-flex"
            >
              <Icon name={collapsed ? "arrowRight" : "arrowLeft"} size={15} />
            </button>
          ) : null}
        </div>
        <div className={`mx-4 mt-4 rounded-[16px] bg-brand p-4 text-white ${collapsed ? "md:hidden" : ""}`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-container">Administrator</p>
          <p className="mt-1 line-clamp-1 font-semibold">{user?.nama ?? "Platform DanusGo"}</p>
          <p className="mt-1 text-xs text-white/75">Pengawas Kampus</p>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
          <p className={`mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-text-muted ${collapsed ? "md:hidden" : ""}`}>
            Kontrol platform
          </p>
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              title={item.label}
              onClick={onClose}
              className={({ isActive }) =>
                [
                  "flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                  collapsed ? "md:justify-center md:px-0" : "",
                  isActive ? "bg-brand-container text-brand" : "text-text-secondary hover:bg-surface-low hover:text-brand",
                ].join(" ")
              }
            >
              <Icon name={item.icon} size={18} />
              <span className={collapsed ? "md:hidden" : ""}>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-border p-3">
          <button
            type="button"
            title="Profil Akun"
            onClick={() => {
              onClose();
              navigate("/admin/profil");
            }}
            className={`flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-xs font-semibold text-text-secondary hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand ${
              collapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <Icon name="user" size={16} />
            <span className={collapsed ? "md:hidden" : ""}>Profil Akun</span>
          </button>
          <button
            type="button"
            title="Keluar"
            onClick={handleLogout}
            className={`flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-xs font-semibold text-terracotta-text hover:bg-terracotta-container focus-visible:outline-2 focus-visible:outline-brand ${
              collapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <Icon name="arrowLeft" size={16} />
            <span className={collapsed ? "md:hidden" : ""}>Keluar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
