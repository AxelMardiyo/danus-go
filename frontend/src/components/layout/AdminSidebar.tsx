import { NavLink } from "react-router-dom";

const menuItems = [
  {
    label: "Dashboard OLAP",
    path: "/admin/olap",
  },
  {
    label: "Bukti Performa",
    path: "/admin/benchmark",
  },
  {
    label: "Pengajuan Seller",
    path: "/admin/pengajuan",
  },
  {
    label: "Master Data",
    path: "/admin/master",
  },
  {
    label: "Pengguna",
    path: "/admin/pengguna",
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
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col border-r border-gray-200 bg-white transition-transform duration-300 md:sticky md:top-0 md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="border-b border-gray-200 px-6 py-5">
          <h1 className="text-2xl font-bold text-emerald-900">DanusGo</h1>
          <p className="mt-1 text-xs text-gray-500">Administration Panel</p>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">Menu Admin</p>

          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) => `block rounded-lg px-3 py-3 text-sm font-medium transition ${isActive ? "bg-emerald-50 text-emerald-900" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-gray-200 px-6 py-4">
          <p className="text-xs text-gray-500">DanusGo Admin</p>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
