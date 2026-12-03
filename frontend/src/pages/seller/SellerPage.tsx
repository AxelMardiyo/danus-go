import { useMemo, useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";

type SellerView = "dashboard" | "menu" | "orders" | "reports" | "pickup";
type MenuItem = {
  emoji: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  stockMax: number;
  category: string;
  promo?: string;
  preOrder?: boolean;
  schedule?: string;
  orderCount?: number;
  active: boolean;
};
type ModalMode = "add" | "edit" | "stock" | "preorder" | null;
const money = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const nav: { id: SellerView; label: string; icon: string }[] = [
  { id: "dashboard", label: "Ringkasan", icon: "▦" },
  { id: "menu", label: "Kelola menu", icon: "☷" },
  { id: "orders", label: "Pesanan masuk", icon: "▤" },
  { id: "reports", label: "Laporan dana", icon: "↗" },
  { id: "pickup", label: "Verifikasi pickup", icon: "✓" },
];
const initialMenus: MenuItem[] = [
  { emoji: "🥟", name: "Dimsum ayam", description: "4 pcs · Ayam & saus mentai", price: 12000, stock: 32, stockMax: 50, category: "Makanan", promo: "Banyak +50%", active: true },
  { emoji: "☕", name: "Es kopi susu", description: "250 ml · Gula aren", price: 10000, stock: 24, stockMax: 40, category: "Minuman", promo: "Banyak +50%", active: true },
  { emoji: "🥪", name: "Risoles mayo", description: "2 pcs · Smoked beef", price: 8000, stock: 8, stockMax: 40, category: "Makanan", promo: "Menipis +20%", active: true },
  { emoji: "🍱", name: "Rice bowl teriyaki", description: "PO Jumat · 11:00", price: 18000, stock: 0, stockMax: 20, category: "Makanan", preOrder: true, schedule: "Jumat, 27 Nov · 11:00", orderCount: 18, active: true },
  { emoji: "🍫", name: "Brownies cokelat", description: "PO Jumat · 12:00", price: 15000, stock: 0, stockMax: 20, category: "Makanan", preOrder: true, schedule: "Jumat, 27 Nov · 12:00", orderCount: 12, active: true },
  { emoji: "🍋", name: "Lemon tea", description: "300 ml · Segar", price: 7000, stock: 22, stockMax: 30, category: "Minuman", promo: "Banyak +50%", active: true },
];
const orders = [
  ["DG-4821", "Ayu Lestari", "Dimsum ayam × 1", "Rp13.000", "PAID"],
  ["DG-4819", "Salsa Amalia", "Es kopi susu × 2", "Rp21.000", "SIAP DIAMBIL"],
  ["DG-4817", "Dimas Putra", "Rice bowl teriyaki × 1", "Rp19.000", "PRE_ORDER"],
];

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Card className="min-h-[100px]" padding="lg">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-2 font-[Poppins] text-xl font-semibold">{value}</p>
      <p className="mt-2 text-[11px] text-text-muted">{note}</p>
    </Card>
  );
}

export default function SellerPage() {
  const [view, setView] = useState<SellerView>("dashboard");
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [menusState, setMenusState] = useState<MenuItem[]>(initialMenus);
  const [menuTab, setMenuTab] = useState<"all" | "preorder">("all");
  const [modal, setModal] = useState<ModalMode>(null);
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<MenuItem>(initialMenus[0]);
  const [stockValue, setStockValue] = useState("32");
  const [pickupCode, setPickupCode] = useState("DG-4821");
  const title: Record<SellerView, [string, string]> = {
    dashboard: ["Selamat siang, panitia 👋", "Pantau penjualan stand dan progres dana kegiatan."],
    menu: ["Kelola menu", "Atur stok, harga, dan pre-order dalam satu tempat."],
    orders: ["Pesanan masuk", "Proses pesanan yang sudah dibayar dengan cepat."],
    reports: ["Laporan dana", "Ringkasan kontribusi penjualan untuk kegiatan."],
    pickup: ["Verifikasi pickup", "Masukkan atau pindai kode pengambilan pembeli."],
  };
  const filteredMenus = useMemo(() => menusState.filter((m) => m.active && (menuTab === "all" || m.preOrder) && `${m.name} ${m.category}`.toLowerCase().includes(query.toLowerCase())), [menusState, menuTab, query]);
  const openAdd = () => {
    setSelected(null);
    setForm({ emoji: "🍱", name: "", description: "", price: 10000, stock: 30, stockMax: 30, category: "Makanan", active: true });
    setModal("add");
  };
  const openEdit = (m: MenuItem) => {
    setSelected(m);
    setForm({ ...m });
    setModal("edit");
  };
  const saveMenu = () => {
    if (!form.name.trim()) return;
    setMenusState((prev) => (selected ? prev.map((m) => (m.name === selected.name ? form : m)) : [...prev, form]));
    setModal(null);
  };
  const openStock = (m: MenuItem) => {
    setSelected(m);
    setStockValue(String(m.stock));
    setModal("stock");
  };
  const saveStock = () => {
    if (!selected) return;
    setMenusState((prev) => prev.map((m) => (m.name === selected.name ? { ...m, stock: Math.max(0, Number(stockValue) || 0), stockMax: Math.max(1, Number(stockValue) || 1) } : m)));
    setModal(null);
  };

  const savePreorder = () => {
    if (!selected) return;
    setMenusState((prev) => prev.map((m) => (m.name === selected.name ? { ...form, preOrder: true } : m)));
    setModal(null);
  };

  return (
    <div className="min-h-screen bg-background text-text-primary md:flex">
      <aside className="hidden w-[232px] shrink-0 flex-col bg-brand p-5 text-white md:flex">
        <div>
          <h1 className="font-[Poppins] text-2xl font-semibold">DanusGo</h1>
          <p className="mt-1 text-xs text-white/65">Portal panitia</p>
        </div>
        <div className="mt-8 rounded-2xl bg-white/10 p-4">
          <p className="font-semibold">BEM Fasilkom</p>
          <p className="mt-1 text-xs text-white/65">Informatics Care 2026</p>
          <Badge className="mt-3 bg-[#d5e6e0] text-brand">Stand aktif</Badge>
        </div>
        <nav className="mt-7 space-y-1">
          {nav.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold ${view === item.id ? "bg-brand-container text-brand" : "text-white/75 hover:bg-white/10"}`}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-white/10 p-4 text-xs leading-5 text-white/75">
          Target kegiatan
          <br />
          <strong className="mt-1 block text-white">Rp8.000.000</strong>
          <div className="mt-3 h-2 rounded-full bg-white/20">
            <div className="h-2 w-[57%] rounded-full bg-[#d5e6e0]" />
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <header className="flex h-[68px] items-center justify-between border-b border-border bg-surface px-5 md:px-8">
          <div className="font-[Poppins] font-semibold md:hidden">DanusGo · Panitia</div>
          <p className="hidden text-sm text-text-muted md:block">BEM Fasilkom / Informatics Care 2026</p>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-semibold sm:block">Nadia Rahma</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-container text-sm font-bold">NR</span>
          </div>
        </header>
        <section className="p-5 pb-24 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[Poppins] text-2xl font-semibold">{title[view][0]}</h1>
              <p className="mt-2 text-sm text-text-muted">{title[view][1]}</p>
            </div>
            {view === "menu" && <Button onClick={openAdd}>+ Tambah menu baru</Button>}
          </div>
          {view === "dashboard" && (
            <>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-text-muted">Kamis, 26 November 2026 · Ini kabar stand kamu hari ini.</p>
                <div className="flex items-center gap-2">
                  <Badge variant="success">Online Sekarang</Badge>
                  <Button variant="secondary" size="sm">
                    Buka etalase ↗
                  </Button>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Pendapatan hari ini" value={money(1248000)} note="↑ 18% dari kemarin" />
                <Metric label="Pesanan masuk" value="86 pesanan" note="12 menunggu disiapkan" />
                <Metric label="Menu aktif" value="6 menu" note="2 pre-order dibuka" />
                <Metric label="Dana terkumpul" value={money(6120000)} note="76,5% target Rp8 juta" />
              </div>
              <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-[Poppins] font-semibold">Penjualan minggu ini</h2>
                      <p className="mt-1 text-xs text-text-muted">Pendapatan · ribu rupiah</p>
                    </div>
                    <span className="text-xs text-text-muted">7 hari terakhir</span>
                  </div>
                  <div className="mt-5 flex h-[145px] items-end gap-2 border-b border-border px-1">
                    {[
                      { v: 650, d: "Jum" },
                      { v: 820, d: "Sab" },
                      { v: 540, d: "Min" },
                      { v: 980, d: "Sen" },
                      { v: 1110, d: "Sel" },
                      { v: 1150, d: "Rab" },
                      { v: 1248, d: "Kam" },
                    ].map((b, i) => (
                      <div key={b.d} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                        <span className="text-[9px] text-text-muted">{b.v}</span>
                        <div className={`w-full rounded-t-md ${i === 6 ? "bg-brand" : "bg-brand-container"}`} style={{ height: `${(b.v / 1248) * 88}%`, minHeight: "18px" }} />
                        <span className="text-[10px] text-text-muted">{b.d}</span>
                      </div>
                    ))}
                  </div>
                </Card>
                <Card className="flex flex-col justify-between bg-brand text-white">
                  <div>
                    <p className="text-[10px] font-semibold tracking-wide text-white/70">SELANGKAH LAGI</p>
                    <h2 className="mt-2 font-[Poppins] text-lg font-semibold leading-snug">Bantu 100 anak tersenyum.</h2>
                    <p className="mt-3 text-sm font-semibold">
                      {money(6120000)} / {money(8000000)}
                    </p>
                    <p className="mt-1 text-xs text-white/70">76,5% target tercapai</p>
                    <div className="mt-3 h-2 rounded-full bg-white/20">
                      <div className="h-2 w-[76.5%] rounded-full bg-brand-container" />
                    </div>
                  </div>
                  <Button className="mt-5 w-full" variant="secondary">
                    Lihat laporan dana
                  </Button>
                </Card>
              </div>
              <RecentOrders />
            </>
          )}
          {view === "menu" && (
            <>
              <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative min-w-0 flex-1">
                  <span className="absolute left-4 top-3 text-text-muted">⌕</span>
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari menu atau kategori" className="min-h-11 w-full rounded-xl border border-border bg-surface px-10 text-sm outline-none focus:border-brand" />
                </div>
                <div className="flex rounded-xl bg-surface-low p-1">
                  <button onClick={() => setMenuTab("all")} className={`rounded-lg px-4 py-2 text-xs font-semibold ${menuTab === "all" ? "bg-white text-brand shadow-sm" : "text-text-muted"}`}>
                    Semua menu ({menusState.filter((m) => m.active).length})
                  </button>
                  <button onClick={() => setMenuTab("preorder")} className={`rounded-lg px-4 py-2 text-xs font-semibold ${menuTab === "preorder" ? "bg-white text-brand shadow-sm" : "text-text-muted"}`}>
                    Pre-order ({menusState.filter((m) => m.active && m.preOrder).length})
                  </button>
                </div>
              </div>
              {filteredMenus.length === 0 ? (
                <Card className="mt-5 text-center text-sm text-text-muted">Tidak ada menu yang cocok dengan pencarian.</Card>
              ) : (
                <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredMenus.map((m) => (
                    <Card key={m.name} padding="md" className="overflow-hidden">
                      <div className="flex items-start gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fff1dc] text-xl">{m.emoji}</span>
                        <div className="min-w-0 flex-1">
                          <h2 className="font-[Poppins] text-sm font-semibold">{m.name}</h2>
                          <p className="mt-1 text-[11px] text-text-muted">{m.description}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{money(m.price)}</span>
                        {m.preOrder ? (
                          <Badge variant="warning">PRE_ORDER · {m.orderCount ?? 0} pesanan</Badge>
                        ) : (
                          <Badge variant="success">
                            OPEN · {m.stock}/{m.stockMax}
                          </Badge>
                        )}
                      </div>
                      {m.promo && <div className="mt-2 inline-flex rounded-full bg-[#dcf8dc] px-2.5 py-1 text-[10px] font-semibold text-[#28613b]">{m.promo}</div>}
                      {m.preOrder && <p className="mt-2 text-[10px] text-text-muted">{m.schedule ?? "Slot pengambilan belum ditentukan"}</p>}
                      <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                        <Button variant="secondary" size="sm" onClick={() => openEdit(m)}>
                          Edit
                        </Button>
                        <button onClick={() => openStock(m)} className="rounded-lg px-3 text-xs font-semibold text-text-primary hover:bg-surface-low">
                          Atur stok
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
              <Card className="mt-5 bg-brand-container" padding="md">
                <p className="font-[Poppins] text-sm font-semibold text-brand">Pre-order bantu panitia menyiapkan stok dengan tepat.</p>
                <p className="mt-1 text-xs text-text-secondary">Batas pemesanan: Kamis, 26 Nov · 20.00 WIB. Pengambilan besok di Selasar GKB.</p>
              </Card>
            </>
          )}
          {view === "orders" && <OrdersInbox />}
          {view === "reports" && <SellerFundReport />}
          {view === "pickup" && (
            <div className="mx-auto mt-5 w-full max-w-[390px] space-y-4 pb-3 md:mx-0 md:max-w-xl md:space-y-6">
              <div className="flex items-center gap-3 md:hidden">
                <button onClick={() => setView("orders")} aria-label="Kembali ke pesanan" className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-lg shadow-sm">
                  ←
                </button>
                <p className="font-[Poppins] text-sm font-semibold">Verifikasi pickup</p>
              </div>
              <div className="md:hidden">
                <h2 className="font-[Poppins] text-[27px] font-semibold leading-[1.12] tracking-tight">
                  Cocokkan,
                  <br />
                  lalu serahkan.
                </h2>
                <p className="mt-4 text-[13px] leading-5 text-text-muted">Masukkan kode pembeli untuk memastikan pesanan sampai ke orang yang tepat.</p>
              </div>
              <Card className="!rounded-[22px] bg-brand text-white" padding="lg">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-white/75">Kode pengambilan</p>
                <label className="mt-3 block rounded-xl bg-background px-3 py-3 text-brand">
                  <span className="block text-[10px] text-text-muted">Kode pembeli</span>
                  <input value={pickupCode} onChange={(e) => setPickupCode(e.target.value.toUpperCase())} placeholder="DG-4821" className="mt-1 w-full bg-transparent font-mono text-sm font-medium outline-none" aria-label="Kode pembeli" />
                </label>
                <Button
                  variant="secondary"
                  className="mt-3 w-full !bg-brand-container !text-brand"
                  onClick={() => {
                    const code = pickupCode.trim();
                    if (code) {
                      setPicked((prev) => [...prev, code]);
                    }
                  }}
                >
                  Cari pesanan
                </Button>
                <p className="mt-3 text-[11px] leading-4 text-white/80">Minta pembeli membuka kode dari halaman Pesanan Saya.</p>
                {picked.length > 0 && <div className="mt-3 rounded-xl bg-[#dcf8dc] p-3 text-xs font-semibold text-[#1c2b27]">✓ {picked[picked.length - 1]} berhasil ditandai sudah diambil.</div>}
              </Card>
              <Card className="!rounded-[22px]" padding="lg">
                <h2 className="font-[Poppins] text-sm font-semibold">Pengambilan terakhir</h2>
                {[
                  { name: "Ayu Lestari", time: "11.38", code: "DG-4819" },
                  { name: "Salsa Amalia", time: "11.25", code: "DG-4817" },
                ].map((item) => (
                  <div key={item.code} className="mt-4 border-t border-border pt-4 first:border-0 first:pt-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-text-muted">
                          {item.name} · {item.time}
                        </p>
                        <Badge variant="success" className="mt-2">
                          COMPLETED
                        </Badge>
                      </div>
                      <span className="font-mono text-xs font-semibold">{item.code}</span>
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </section>
      </main>
      <nav className="fixed bottom-0 left-0 right-0 z-10 flex justify-around border-t border-border bg-surface p-2 md:hidden">
        {nav.map((item) => (
          <button key={item.id} onClick={() => setView(item.id)} className={`min-h-11 px-2 text-[10px] font-semibold ${view === item.id ? "text-brand" : "text-text-muted"}`}>
            {item.icon}
            <span className="ml-1">{item.label}</span>
          </button>
        ))}
      </nav>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2b27]/45 p-4 backdrop-blur-[2px]" onClick={() => setModal(null)}>
          <div className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto rounded-[24px] border border-[#e5e2dd] bg-[#faf7f2] p-6 shadow-[0_24px_70px_rgba(28,43,39,0.22)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#52625d]">Kelola menu</p>
                <h2 className="mt-2 font-[Poppins] text-[22px] font-semibold leading-tight text-[#1c2b27]">
                  {modal === "add" ? "Tambah menu baru" : modal === "edit" ? "Edit informasi menu" : modal === "stock" ? "Atur stok menu" : "Pre-order aktif"}
                </h2>
              </div>
              <button onClick={() => setModal(null)} className="rounded-full bg-[#f3f0eb] px-3 py-1.5 text-xs font-medium text-[#52625d] hover:bg-[#e5e2dd]">
                Tutup ×
              </button>
            </div>
            {modal === "stock" ? (
              <>
                <p className="mt-4 text-sm text-[#52625d]">{selected?.name}</p>
                <label className="mt-4 block text-xs font-semibold text-[#52625d]">
                  Stok tersisa
                  <input
                    type="number"
                    min="0"
                    value={stockValue}
                    onChange={(e) => setStockValue(e.target.value)}
                    className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                  />
                </label>
                <label className="mt-4 block text-xs font-semibold text-[#52625d]">
                  Satuan stok
                  <select defaultValue="porsi / gelas" className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]">
                    <option>porsi / gelas</option>
                    <option>pcs</option>
                    <option>box</option>
                  </select>
                </label>
                <div className="mt-4 rounded-[14px] bg-[#d5e6e0] p-4 text-xs leading-5 text-[#52625d]">Perubahan stok memengaruhi ketersediaan menu yang dilihat pembeli.</div>
                <Button className="mt-4 w-full" onClick={saveStock}>
                  Simpan stok
                </Button>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm leading-5 text-[#52625d]">{modal === "preorder" ? "Atur jadwal dan batas pesanan pre-order." : "Lengkapi informasi sebelum menu ditayangkan."}</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold">
                    Emoji/icon
                    <input
                      value={form.emoji}
                      onChange={(e) => setForm({ ...form, emoji: e.target.value })}
                      className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Kategori
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                    >
                      <option>Makanan</option>
                      <option>Minuman</option>
                      <option>Camilan</option>
                    </select>
                  </label>
                </div>
                <label className="mt-3 block text-xs font-semibold">
                  Nama menu
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Contoh: Puding cokelat"
                    className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                  />
                </label>
                <label className="mt-3 block text-xs font-semibold">
                  Deskripsi
                  <input
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Deskripsi singkat menu"
                    className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                  />
                </label>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold">
                    Harga per porsi
                    <input
                      type="number"
                      min="0"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                      className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Stok tersedia
                    <input
                      type="number"
                      min="0"
                      value={form.stock}
                      onChange={(e) => setForm({ ...form, stock: Number(e.target.value), stockMax: Number(e.target.value) })}
                      className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                    />
                  </label>
                </div>
                {modal === "preorder" && (
                  <label className="mt-3 block text-xs font-semibold">
                    Jadwal pengambilan
                    <input
                      value={form.schedule ?? ""}
                      onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                      placeholder="Jumat, 27 Nov · 11:00"
                      className="mt-2 min-h-[60px] w-full rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] px-4 text-sm font-medium text-[#1c2b27] outline-none focus:border-[#1c2b27]"
                    />
                  </label>
                )}
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <Button variant="secondary" onClick={() => setModal(null)}>
                    Batal
                  </Button>
                  <Button onClick={modal === "preorder" ? savePreorder : saveMenu}>{modal === "preorder" ? "Simpan pre-order" : "Simpan menu"}</Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
function RecentOrders() {
  return (
    <Card className="mt-6" padding="none">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <h2 className="font-[Poppins] font-semibold">Pesanan terbaru</h2>
          <p className="mt-1 text-xs text-text-muted">Aktivitas transaksi stand hari ini</p>
        </div>
        <Button variant="secondary" size="sm">
          Lihat semua
        </Button>
      </div>
      <OrderTable actionLabel="Buka" embedded />
    </Card>
  );
}
function OrderTable({ actionLabel, embedded = false }: { actionLabel: string; embedded?: boolean }) {
  return (
    <div className={embedded ? "" : "mt-5 overflow-hidden rounded-[20px] border border-border bg-surface"}>
      <div className="overflow-x-auto">
        <table className="min-w-[700px] w-full text-left text-sm">
          <thead className="bg-surface-low text-xs text-text-muted">
            <tr>
              <th className="px-5 py-3">ID pesanan</th>
              <th className="px-5 py-3">Pembeli</th>
              <th className="px-5 py-3">Pesanan</th>
              <th className="px-5 py-3">Total</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o[0]} className="border-t border-border">
                <td className="px-5 py-3 font-semibold">{o[0]}</td>
                <td className="px-5 py-3">{o[1]}</td>
                <td className="px-5 py-3">{o[2]}</td>
                <td className="px-5 py-3">{o[3]}</td>
                <td className="px-5 py-3">
                  <Badge variant={o[4] === "PRE_ORDER" ? "warning" : "success"}>{o[4]}</Badge>
                </td>
                <td className="px-5 py-3">
                  <Button variant="secondary" size="sm">
                    {actionLabel}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type InboxOrder = { id: string; time: string; buyer: string; item: string; payment: string; status: "APPROVED" | "PENDING" | "COMPLETED"; total: string };
const inboxInitial: InboxOrder[] = [
  { id: "DG-04821", time: "11.42", buyer: "Nadia Putri", item: "Dimsum ayam × 1", payment: "Rp13.000", total: "Rp13.000", status: "APPROVED" },
  { id: "DG-04820", time: "11.38", buyer: "Raka Pratama", item: "Rice bowl × 2", payment: "Rp37.000", total: "Rp37.000", status: "PENDING" },
  { id: "DG-04819", time: "11.32", buyer: "Ayu Lestari", item: "Dimsum ayam × 2", payment: "Rp25.000", total: "Rp25.000", status: "COMPLETED" },
  { id: "DG-04818", time: "11.25", buyer: "Dimas Fajar", item: "Kopi susu × 1", payment: "Rp11.000", total: "Rp11.000", status: "APPROVED" },
  { id: "DG-04817", time: "11.20", buyer: "Salsa Amalia", item: "Risoles mayo × 3", payment: "Rp25.000", total: "Rp25.000", status: "COMPLETED" },
];
function OrdersInbox() {
  const [rows, setRows] = useState<InboxOrder[]>(inboxInitial);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua status");
  const [dayFilter, setDayFilter] = useState("Hari ini");
  const [modalOrder, setModalOrder] = useState<InboxOrder | null>(null);
  const [modalType, setModalType] = useState<"prepare" | "detail" | "pickup" | "saved" | null>(null);
  const filtered = rows.filter((o) => {
    const matchSearch = `${o.id} ${o.buyer} ${o.item}`.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "Semua status" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });
  const open = (order: InboxOrder, type: "prepare" | "detail") => {
    setModalOrder(order);
    setModalType(type);
  };
  const confirmPrepare = () => {
    if (modalOrder) setRows((prev) => prev.map((o) => (o.id === modalOrder.id ? { ...o, status: "PENDING" } : o)));
    setModalType("saved");
  };
  const startPickup = () => {
    setModalOrder(null);
    setModalType("pickup");
  };
  const closeModal = () => {
    setModalOrder(null);
    setModalType(null);
  };
  return (
    <>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <Metric label="Perlu diproses" value={`${rows.filter((o) => o.status === "APPROVED").length + 10} pesanan`} note="Pembayaran sudah diterima" />
        <Metric label="Siap diambil" value={`${rows.filter((o) => o.status === "PENDING").length + 22} pesanan`} note="Menunggu pembeli" />
        <Metric label="Selesai hari ini" value={`${rows.filter((o) => o.status === "COMPLETED").length + 47} pesanan`} note="Terima kasih, panitia!" />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <span className="absolute left-4 top-3 text-text-muted">⌕</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pesanan: ID, nama, atau kode ambil"
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-10 text-sm outline-none focus:border-brand"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option>Semua status</option>
          <option value="APPROVED">APPROVED</option>
          <option value="PENDING">PENDING</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
        <select value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} className="min-h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option>Hari ini</option>
          <option>7 hari terakhir</option>
          <option>Semua hari</option>
        </select>
        <Button onClick={startPickup}>Verifikasi pickup</Button>
      </div>
      <div className="mt-4 overflow-hidden rounded-[20px] border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-surface-low text-[11px] text-text-muted">
              <tr>
                <th className="px-4 py-3">ID & waktu</th>
                <th className="px-4 py-3">Pembeli</th>
                <th className="px-4 py-3">Pesanan</th>
                <th className="px-4 py-3">Pembayaran</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{o.id}</p>
                    <p className="mt-1 text-[10px] text-text-muted">{o.time}</p>
                  </td>
                  <td className="px-4 py-3">{o.buyer}</td>
                  <td className="px-4 py-3">{o.item}</td>
                  <td className="px-4 py-3">{o.payment}</td>
                  <td className="px-4 py-3">
                    <Badge variant={o.status === "PENDING" ? "warning" : o.status === "COMPLETED" ? "success" : "success"}>{o.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {o.status === "APPROVED" ? (
                      <Button size="sm" variant="secondary" onClick={() => open(o, "prepare")}>
                        Siapkan
                      </Button>
                    ) : (
                      <button onClick={() => open(o, "detail")} className="rounded-lg px-3 py-2 text-xs font-semibold hover:bg-surface-low">
                        Detail
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-text-muted">
                    Tidak ada pesanan yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Card className="mt-4 bg-brand-container" padding="md">
        <p className="font-[Poppins] text-sm font-semibold text-brand">Alur pesanan yang rapi, pembeli lebih happy.</p>
        <p className="mt-2 text-xs text-text-secondary">1 Pembayaran diterima　→　2 Siapkan pesanan　→　3 Verifikasi kode　→　4 Serahkan pesanan</p>
      </Card>
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2b27]/45 p-4 backdrop-blur-[2px]" onClick={closeModal}>
          <div className="w-full max-w-[390px] max-h-[90vh] overflow-y-auto rounded-[24px] border border-[#e5e2dd] bg-[#faf7f2] p-6 shadow-[0_24px_70px_rgba(28,43,39,0.22)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end">
              <button onClick={closeModal} className="rounded-full bg-[#f3f0eb] px-3 py-1.5 text-xs text-[#52625d]">
                Tutup ×
              </button>
            </div>
            {modalType === "prepare" && (
              <>
                <h2 className="font-[Poppins] text-[22px] font-semibold text-[#1c2b27]">Siapkan pesanan</h2>
                <p className="mt-2 text-sm text-text-muted">Pembayaran sudah dikonfirmasi. Pastikan pesanan sesuai sebelum disiapkan.</p>
                <div className="mt-4 rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] p-4 text-sm leading-6 text-[#1c2b27]">
                  <strong>
                    {modalOrder?.id} · {modalOrder?.buyer}
                  </strong>
                  <p className="mt-1">{modalOrder?.item}</p>
                  <p className="mt-1 font-semibold">{modalOrder?.total}</p>
                </div>
                <Button className="mt-4 w-full" onClick={confirmPrepare}>
                  Lanjut verifikasi pickup
                </Button>
              </>
            )}
            {modalType === "detail" && (
              <>
                <h2 className="font-[Poppins] text-[22px] font-semibold text-[#1c2b27]">Detail pesanan</h2>
                <div className="mt-4 rounded-[14px] border border-[#e5e2dd] bg-[#f3f0eb] p-4 text-sm leading-6 text-[#1c2b27]">
                  <strong>
                    {modalOrder?.id} · {modalOrder?.buyer}
                  </strong>
                  <p className="mt-2">{modalOrder?.item}</p>
                  <p className="mt-1">{modalOrder?.total}</p>
                  <p className="mt-2">
                    <Badge variant={modalOrder?.status === "COMPLETED" ? "success" : "warning"}>{modalOrder?.status}</Badge>
                  </p>
                </div>
                <Button className="mt-4 w-full" variant="secondary" onClick={closeModal}>
                  Tutup detail
                </Button>
              </>
            )}
            {modalType === "pickup" && (
              <>
                <h2 className="font-[Poppins] text-lg font-semibold">Verifikasi pickup</h2>
                <p className="mt-2 text-sm text-text-muted">Untuk menyelesaikan pengambilan, gunakan halaman Verifikasi pickup dari sidebar.</p>
                <Button className="mt-4 w-full" onClick={closeModal}>
                  Kembali ke pesanan
                </Button>
              </>
            )}
            {modalType === "saved" && (
              <>
                <h2 className="font-[Poppins] text-lg font-semibold">Perubahan tersimpan ✓</h2>
                <p className="mt-4 rounded-[14px] bg-[#d5e6e0] p-4 text-sm leading-5 text-[#52625d]">Status pesanan {modalOrder?.id} telah diperbarui pada mock UI. Data belum dikirim ke backend.</p>
                <Button className="mt-4 w-full" onClick={closeModal}>
                  Kembali ke pesanan
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function SellerFundReport() {
  const [period, setPeriod] = useState("20–26 November 2026");
  const sales = [
    { day: "Jum", value: 650 },
    { day: "Sab", value: 820 },
    { day: "Min", value: 540 },
    { day: "Sen", value: 980 },
    { day: "Sel", value: 1110 },
    { day: "Rab", value: 1150 },
    { day: "Kam", value: 1248 },
  ];
  const contributions = [
    { menu: "Dimsum ayam", sold: "210 porsi", sales: "Rp2.520.000", contribution: "38,8%" },
    { menu: "Rice bowl teriyaki", sold: "151 porsi", sales: "Rp2.718.000", contribution: "41,8%" },
    { menu: "Es kopi susu", sold: "78 gelas", sales: "Rp780.000", contribution: "12,0%" },
    { menu: "Menu lainnya", sold: "40 porsi", sales: "Rp480.000", contribution: "7,4%" },
  ];
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl bg-surface-low px-3 py-2">
          <span className="text-xs text-text-muted">Periode</span>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} className="bg-transparent text-xs font-semibold outline-none">
            <option>20–26 November 2026</option>
            <option>13–19 November 2026</option>
            <option>1–26 November 2026</option>
          </select>
        </div>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          Ekspor laporan ↗
        </Button>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Metric label="Penjualan kotor" value="Rp6.498.000" note="479 porsi terjual" />
        <Metric label="Biaya bahan" value="Rp378.000" note="Dicatat oleh bendahara" />
        <Metric label="Dana bersih" value="Rp6.120.000" note="76,5% dari target" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(250px,0.42fr)]">
        <Card padding="md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-[Poppins] text-sm font-semibold">Tren penjualan</h2>
              <p className="mt-1 text-[10px] text-text-muted">Pendapatan · ribu rupiah</p>
            </div>
            <span className="text-[10px] text-text-muted">7 hari terakhir</span>
          </div>
          <div className="mt-5 flex h-[150px] items-end gap-2 border-b border-border px-1">
            {sales.map((b, i) => (
              <div key={b.day} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                <span className="text-[9px] text-text-muted">{b.value}</span>
                <div className={`w-full rounded-t-md ${i === 6 ? "bg-brand" : "bg-brand-container"}`} style={{ height: `${(b.value / 1248) * 88}%`, minHeight: "16px" }} />
                <span className="text-[10px] text-text-muted">{b.day}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card padding="md">
          <div className="flex items-start justify-between">
            <h2 className="font-[Poppins] text-sm font-semibold">Ringkasan kegiatan</h2>
            <span className="text-[10px] font-semibold">Rp8.000.000</span>
          </div>
          <p className="mt-4 text-[10px] text-text-muted">Target kegiatan</p>
          <p className="mt-1 font-[Poppins] text-lg font-semibold">Rp8.000.000</p>
          <div className="mt-3 h-2 rounded-full bg-surface-low">
            <div className="h-2 w-[76.5%] rounded-full bg-brand" />
          </div>
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-text-muted">Dana bersih</span>
              <strong>Rp6.120.000</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-text-muted">Sisa target</span>
              <strong>Rp1.880.000</strong>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
            <Badge variant="success">OPEN</Badge>
            <span className="text-[10px] text-text-muted">Informatics Care 2026</span>
          </div>
          <p className="mt-2 text-[10px] text-text-muted">BEM Fasilkom · 12 Desember 2026</p>
        </Card>
      </div>
      <Card className="mt-4 overflow-hidden" padding="none">
        <div className="px-4 py-3">
          <h2 className="font-[Poppins] text-sm font-semibold">Kontribusi per menu</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="bg-surface-low text-[10px] text-text-muted">
              <tr>
                <th className="px-4 py-2.5">Menu</th>
                <th className="px-4 py-2.5">Terjual</th>
                <th className="px-4 py-2.5">Penjualan</th>
                <th className="px-4 py-2.5">Kontribusi</th>
              </tr>
            </thead>
            <tbody>
              {contributions.map((row) => (
                <tr key={row.menu} className="border-t border-border">
                  <td className="px-4 py-3 font-medium">{row.menu}</td>
                  <td className="px-4 py-3 text-text-secondary">{row.sold}</td>
                  <td className="px-4 py-3 text-text-secondary">{row.sales}</td>
                  <td className="px-4 py-3 font-semibold">{row.contribution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
