import { NavLink } from "react-router-dom";

const menuItems = [
  { label: "Ringkasan", path: "/admin/ringkasan", icon: "▦" },
  { label: "Pengajuan seller", path: "/admin/pengajuan", icon: "✓" },
  { label: "Master data", path: "/admin/master", icon: "▦" },
  { label: "Pengguna", path: "/admin/pengguna", icon: "♙" },
  { label: "Persetujuan organisasi", path: "/admin/organisasi", icon: "◇" },
  { label: "Moderasi stand", path: "/admin/stand", icon: "◫" },
  { label: "Transaksi platform", path: "/admin/transaksi", icon: "▤" },
  { label: "Pengaturan platform", path: "/admin/pengaturan", icon: "⚙" },
  { label: "Analitik OLAP", path: "/admin/olap", icon: "↗" },
];
type AdminSidebarProps = { isOpen: boolean; onClose: () => void };

export default function AdminSidebar({ isOpen, onClose }: AdminSidebarProps) {
  return <>{isOpen && <button type="button" aria-label="Tutup menu admin" onClick={onClose} className="fixed inset-0 z-30 bg-black/40 md:hidden"/>}<aside className={["fixed inset-y-0 left-0 z-40 flex h-screen w-[232px] shrink-0 flex-col border-r border-border bg-surface transition-transform duration-300 md:sticky md:top-0 md:translate-x-0", isOpen ? "translate-x-0" : "-translate-x-full"].join(" ")}>
    <div className="border-b border-border px-5 py-6"><h1 className="font-[Poppins] text-2xl font-semibold text-brand">DanusGo</h1><p className="mt-1 text-xs text-text-muted">Control center</p></div>
    <div className="m-5 rounded-2xl bg-brand p-4 text-white"><p className="text-xs text-white/65">ADMINISTRATOR</p><p className="mt-1 font-semibold">Platform DanusGo</p><p className="mt-2 text-xs text-white/65">Kampus UPN Veteran Jatim</p></div>
    <nav className="flex-1 space-y-1 px-3"><p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-wider text-text-muted">Kontrol platform</p>{menuItems.map(item => <NavLink key={item.path} to={item.path} onClick={onClose} className={({isActive}) => ["flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors", isActive ? "bg-brand-container text-brand" : "text-text-secondary hover:bg-surface-low hover:text-brand"].join(" ")}><span className="w-5 text-center" aria-hidden="true">{item.icon}</span>{item.label}</NavLink>)}</nav>
    <div className="border-t border-border px-5 py-4"><p className="text-xs text-text-muted">Akses admin berwenang</p></div>
  </aside></>;
}
