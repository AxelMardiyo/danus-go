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
type AdminSidebarProps = { isOpen: boolean; onClose: () => void };

export default function AdminSidebar({ isOpen, onClose }: AdminSidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    onClose();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {isOpen && <button type="button" aria-label="Tutup menu admin" onClick={onClose} className="fixed inset-0 z-30 bg-brand/40 md:hidden" />}
      <aside
        aria-label="Navigasi admin"
        className={[
          "fixed inset-y-0 left-0 z-40 flex h-screen w-[240px] shrink-0 flex-col border-r border-border bg-surface transition-transform duration-300 md:sticky md:top-0 md:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="border-b border-border px-5 py-5">
          <h1 className="font-[Poppins] text-2xl font-semibold text-brand">DanusGo</h1>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-text-muted">Admin Control Center</p>
        </div>
        <div className="mx-4 mt-4 rounded-[16px] bg-brand p-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-container">Administrator</p>
          <p className="mt-1 font-semibold">{user?.nama ?? "Platform DanusGo"}</p>
          <p className="mt-1 text-xs text-white/75">Pengawas Kampus</p>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
          <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-text-muted">Kontrol platform</p>
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) =>
                [
                  "flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                  isActive ? "bg-brand-container text-brand" : "text-text-secondary hover:bg-surface-low hover:text-brand",
                ].join(" ")
              }
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-border p-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate("/profil");
            }}
            className="flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-xs font-semibold text-text-secondary hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name="user" size={16} />
            <span>Profil Akun</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-xs font-semibold text-terracotta-text hover:bg-terracotta-container focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name="arrowLeft" size={16} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
