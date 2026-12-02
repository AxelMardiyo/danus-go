import { NavLink } from "react-router-dom";

const menuItems = [
  {
    label: "Dashboard OLAP",
    path: "/admin/olap",
    icon: "▦",
  },
  {
    label: "Bukti Performa",
    path: "/admin/benchmark",
    icon: "⌁",
  },
  {
    label: "Pengajuan Seller",
    path: "/admin/pengajuan",
    icon: "♧",
  },
  {
    label: "Master Data",
    path: "/admin/master",
    icon: "▤",
  },
  {
    label: "Pengguna",
    path: "/admin/pengguna",
    icon: "♙",
  },
];

type AdminSidebarProps = {
  isOpen: boolean;
  onClose: () => void;
};

function AdminSidebar({ isOpen, onClose }: AdminSidebarProps) {
  return (
    <>
      {isOpen && <button type="button" aria-label="Tutup menu admin" onClick={onClose} className="fixed inset-0 z-30 bg-black/40 md:hidden" />}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col",
          "border-r border-border bg-surface",
          "transition-transform duration-300",
          "md:sticky md:top-0 md:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="border-b border-border px-6 py-6">
          <h1 className="text-2xl font-bold tracking-tight text-brand">DanusGo</h1>
          <p className="mt-1 text-xs text-text-muted">Administration Panel</p>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-text-muted">Menu Admin</p>

          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) =>
                [
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5",
                  "text-sm font-medium transition-colors duration-200",
                  isActive ? "bg-brand-container text-brand" : "text-text-secondary hover:bg-surface-low hover:text-brand",
                ].join(" ")
              }
            >
              <span className="w-5 text-center text-base" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border px-6 py-4">
          <p className="text-xs text-text-muted">DanusGo Admin</p>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
