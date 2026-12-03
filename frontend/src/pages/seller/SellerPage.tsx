import { useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";

type SellerView = "dashboard" | "menu" | "orders" | "reports" | "pickup";
const money = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const nav: { id: SellerView; label: string; icon: string }[] = [
  { id: "dashboard", label: "Ringkasan", icon: "▦" },
  { id: "menu", label: "Kelola menu", icon: "☷" },
  { id: "orders", label: "Pesanan masuk", icon: "▤" },
  { id: "reports", label: "Laporan dana", icon: "↗" },
  { id: "pickup", label: "Verifikasi pickup", icon: "✓" },
];
const menus = [
  ["🥟", "Dimsum ayam", "Rp12.000", "32 porsi"],
  ["☕", "Es kopi susu", "Rp10.000", "24 gelas"],
  ["🥪", "Risoles mayo", "Rp8.000", "18 porsi"],
  ["🍱", "Rice bowl teriyaki", "Rp18.000", "Pre-order"],
  ["🍫", "Brownies cokelat", "Rp10.000", "12 porsi"],
  ["🍋", "Lemon tea", "Rp7.000", "20 gelas"],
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
function Bars() {
  return (
    <div className="mt-6 flex h-32 items-end gap-3 border-b border-border px-2">
      {[44, 53, 36, 66, 77, 81, 90].map((v, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-2">
          <span className="w-full rounded-t-lg bg-brand-container" style={{ height: `${v}%` }} />
          <span className="text-[10px] text-text-muted">{["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"][i]}</span>
        </div>
      ))}
    </div>
  );
}

export default function SellerPage() {
  const [view, setView] = useState<SellerView>("dashboard");
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const title: Record<SellerView, [string, string]> = {
    dashboard: ["Selamat siang, panitia 👋", "Pantau penjualan stand dan progres dana kegiatan."],
    menu: ["Kelola menu", "Atur menu, harga, dan ketersediaan stand kamu."],
    orders: ["Pesanan masuk", "Proses pesanan yang sudah dibayar dengan cepat."],
    reports: ["Laporan dana", "Ringkasan kontribusi penjualan untuk kegiatan."],
    pickup: ["Verifikasi pickup", "Masukkan atau pindai kode pengambilan pembeli."],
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
            {view === "menu" && <Button>+ Tambah menu</Button>}
          </div>
          {view === "dashboard" && (
            <>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-text-muted">Kamis, 26 November 2026 · Ini kabar stand kamu hari ini.</p>
                </div>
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
              <div className="mt-6 flex flex-wrap gap-3">
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari menu" className="min-h-11 flex-1 rounded-xl border border-border bg-surface px-4 text-sm outline-none focus:border-brand" />
                <Button variant="secondary">Status: semua</Button>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {menus
                  .filter((m) => m[1].toLowerCase().includes(query.toLowerCase()))
                  .map((m) => (
                    <Card key={m[1]}>
                      <div className="flex items-start justify-between">
                        <span className="rounded-2xl bg-[#ffeeda] p-3 text-2xl">{m[0]}</span>
                        <Badge variant={m[3] === "Pre-order" ? "warning" : "success"}>{m[3] === "Pre-order" ? "PRE_ORDER" : "OPEN"}</Badge>
                      </div>
                      <h2 className="mt-4 font-[Poppins] font-semibold">{m[1]}</h2>
                      <p className="mt-1 text-sm font-semibold">{m[2]}</p>
                      <p className="mt-1 text-xs text-text-muted">{m[3]} tersedia</p>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <Button variant="secondary" size="sm">
                          Edit
                        </Button>
                        <Button variant="outline" size="sm">
                          Nonaktifkan
                        </Button>
                      </div>
                    </Card>
                  ))}
              </div>
              <Card className="mt-6 bg-[#ffeeda]">
                <strong className="font-[Poppins]">Info pre-order</strong>
                <p className="mt-1 text-sm text-text-secondary">Menu pre-order tampil untuk slot pengambilan berikutnya.</p>
              </Card>
            </>
          )}
          {view === "orders" && (
            <>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <Metric label="Pesanan baru" value="5" note="Perlu diproses" />
                <Metric label="Sedang disiapkan" value="8" note="Dalam antrean" />
                <Metric label="Siap diambil" value="9" note="Tunjukkan kode pickup" />
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <input placeholder="Cari ID atau pembeli" className="min-h-11 flex-1 rounded-xl border border-border bg-surface px-4 text-sm" />
                <Button variant="secondary">Semua status</Button>
              </div>
              <OrderTable actionLabel="Siapkan" />
            </>
          )}
          {view === "reports" && (
            <>
              <div className="mt-6 flex items-center justify-between rounded-[20px] bg-surface p-4">
                <span className="text-sm font-semibold">Periode laporan</span>
                <Button variant="secondary" size="sm">
                  18–24 Nov 2026
                </Button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Metric label="Penjualan bersih" value={money(4560000)} note="Setelah biaya layanan" />
                <Metric label="Target kegiatan" value={money(8000000)} note="Informatics Care 2026" />
                <Metric label="Sisa target" value={money(3440000)} note="43% lagi" />
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_330px]">
                <Card>
                  <h2 className="font-[Poppins] font-semibold">Tren penjualan</h2>
                  <Bars />
                </Card>
                <Card>
                  <h2 className="font-[Poppins] font-semibold">Alokasi dana</h2>
                  <p className="mt-5 text-sm text-text-muted">Dana bersih</p>
                  <p className="font-[Poppins] text-2xl font-semibold">{money(4560000)}</p>
                  <hr className="my-4 border-border" />
                  <p className="text-sm text-text-muted">Kontribusi terbesar</p>
                  <p className="mt-1 font-semibold">Dimsum ayam · 31%</p>
                </Card>
              </div>
              <OrderTable actionLabel="Detail" />
            </>
          )}
          {view === "pickup" && (
            <>
              <Card className="mt-6 max-w-xl">
                <h2 className="font-[Poppins] text-xl font-semibold">Verifikasi kode pickup</h2>
                <p className="mt-2 text-sm text-text-muted">Masukkan kode yang ditunjukkan pembeli.</p>
                <div className="mt-5 flex gap-3">
                  <input placeholder="DG-0000" className="min-h-11 flex-1 rounded-xl border border-border px-4 font-mono text-lg" />
                  <Button onClick={() => setPicked([...picked, "DG-4821"])}>Verifikasi</Button>
                </div>
                {picked.length > 0 && <div className="mt-4 rounded-xl bg-sage p-4 text-sm font-semibold text-brand">✓ DG-4821 berhasil ditandai sudah diambil.</div>}
              </Card>
              <Card className="mt-6 max-w-xl">
                <h2 className="font-[Poppins] font-semibold">Pickup terbaru</h2>
                {["Ayu Lestari · 11.38", "Salsa Amalia · 11.25", "Dimas Putra · 11.12"].map((n) => (
                  <div key={n} className="mt-4 flex items-center justify-between border-t border-border pt-4">
                    <span className="text-sm">{n}</span>
                    <Badge variant="success">COMPLETED</Badge>
                  </div>
                ))}
              </Card>
            </>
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
