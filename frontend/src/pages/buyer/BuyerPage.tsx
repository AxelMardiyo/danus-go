import CheckoutPage from "./CheckoutPage";
import { useMemo, useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";

type View = "radar" | "stand" | "detail" | "cart" | "checkout" | "ticket" | "orders" | "favorites" | "account";
type Product = {
  icon: string;
  name: string;
  detail: string;
  price: number;
  stock: string;
  kind: "Makanan" | "Minuman";
  tone: string;
};

const products: Product[] = [
  { icon: "🥟", name: "Dimsum ayam", detail: "BEM Fasilkom · Selasar GKB", price: 12000, stock: "OPEN · 32 porsi", kind: "Makanan", tone: "bg-[#ffeeda]" },
  { icon: "☕", name: "Es kopi susu", detail: "BEM Fasilkom · Selasar GKB", price: 10000, stock: "OPEN · 24 gelas", kind: "Minuman", tone: "bg-[#d5e6e0]" },
  { icon: "🍱", name: "Rice bowl teriyaki", detail: "BEM Fasilkom · Pre-order besok", price: 18000, stock: "PRE_ORDER", kind: "Makanan", tone: "bg-[#ffede8]" },
];

const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

function DeviceStatusBar() {
  return (
    <div aria-hidden="true" className="mx-auto flex h-7 max-w-[390px] items-center justify-between px-5 text-[10px] font-semibold tracking-wide text-text-primary">
      <span>9:41</span>
      <span className="flex items-center gap-1.5">
        <span>●●●</span>
        <span>◖</span>
        <span>▰</span>
      </span>
    </div>
  );
}

function ProductCard({ product, onClick }: { product: Product; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-[90px] w-full rounded-[20px] border border-border bg-surface p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)] focus-visible:outline-brand">
      <span className="flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${product.tone}`}>{product.icon}</span>
        <span className="min-w-0 flex-1">
          <strong className="block font-[Poppins] text-sm font-semibold leading-[20px]">{product.name}</strong>
          <span className="mt-0.5 block text-[11px] leading-4 text-text-muted">{product.detail}</span>
        </span>
      </span>
      <span className="mt-2 flex items-center justify-between gap-2 text-xs font-semibold leading-4">
        <span>{rupiah(product.price)}</span>
        <span className="shrink-0 text-[9px] font-medium leading-3 text-text-muted">{product.stock}</span>
      </span>
    </button>
  );
}

function MobileNav({ active, navigate }: { active: View; navigate: (view: View) => void }) {
  const items: { view: View; label: string; icon: string }[] = [
    { view: "radar", label: "Radar", icon: "⌂" },
    { view: "orders", label: "Pesanan", icon: "▤" },
    { view: "favorites", label: "Favorit", icon: "♡" },
    { view: "account", label: "Akun", icon: "☻" },
  ];

  return (
    <nav
      aria-label="Navigasi pembeli"
      className="fixed bottom-0 left-1/2 z-30 flex h-[64px] w-full max-w-[390px] -translate-x-1/2 items-stretch justify-between border-t border-border/70 bg-surface px-2 py-2 md:bottom-6 md:max-w-3xl md:rounded-2xl md:border md:shadow-[var(--shadow-card)]"
    >
      {items.map((item) => (
        <button
          type="button"
          key={item.view}
          onClick={() => navigate(item.view)}
          aria-current={active === item.view ? "page" : undefined}
          className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[10px] font-semibold transition ${
            active === item.view ? "bg-brand-container text-brand" : "text-text-muted hover:bg-surface-low"
          }`}
        >
          <span aria-hidden="true" className="text-[14px] leading-4">
            {item.icon}
          </span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

export default function BuyerPage() {
  const [view, setView] = useState<View>("radar");
  const [category, setCategory] = useState("Semua");
  const [selected, setSelected] = useState<Product>(products[0]);
  const [quantity, setQuantity] = useState(1);
  const [detailReturn, setDetailReturn] = useState<View>("radar");
  const [panitiaNote, setPanitiaNote] = useState("");
  const [ordersTab, setOrdersTab] = useState<"latest" | "completed">("latest");

  const visibleProducts = useMemo(() => products.filter((product) => category === "Semua" || product.kind === category), [category]);

  const choose = (product: Product) => {
    setDetailReturn(view);
    setSelected(product);
    setQuantity(1);
    setPanitiaNote("");
    setView("detail");
  };

  const total = selected.price * quantity + 1000;

  return (
    <main className="min-h-screen bg-background pb-[76px] text-text-primary md:pb-28">
      {view === "radar" && (
        <>
          <DeviceStatusBar />
          <header className="mx-auto rounded-b-[28px] bg-surface px-5 pb-5 pt-3 shadow-[0_6px_10px_rgba(28,43,38,.06)] md:mt-6 md:max-w-6xl md:rounded-[28px] md:px-10 md:py-8">
            <p className="text-sm leading-5 text-text-muted">Hai, Nadia 👋</p>
            <h1 className="mt-2 font-[Poppins] text-[28px] font-bold leading-[34px] tracking-[-.5px]">Mau nyemil apa?</h1>
            <p className="mt-2 text-xs leading-5 text-text-muted">Jajan kecilmu, dampak besarnya.</p>
            <button type="button" className="mt-4 flex min-h-10 w-full items-center rounded-xl bg-surface-low px-4 text-xs font-medium text-text-muted transition hover:bg-brand-container hover:text-brand md:max-w-xl">
              <span aria-hidden="true" className="mr-2 text-base">
                ⌕
              </span>
              Cari menu atau organisasi
            </button>
          </header>

          <section className="mx-auto space-y-4 px-5 pb-5 pt-4 md:max-w-6xl md:space-y-6 md:px-10 md:py-8">
            <div className="grid grid-cols-3 gap-2 md:max-w-xl">
              {["Semua", "Makanan", "Minuman"].map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setCategory(item)}
                  className={`min-h-10 rounded-xl px-2 text-xs font-semibold transition ${category === item ? "bg-brand-container text-brand" : "bg-surface text-text-muted hover:bg-surface-low"}`}
                >
                  {item}
                </button>
              ))}
            </div>

            <article className="rounded-[20px] border border-border bg-brand p-4 text-white md:grid md:grid-cols-[1fr_auto] md:items-center md:gap-8 md:p-7">
              <div>
                <h2 className="font-[Poppins] text-sm font-semibold leading-[22px]">Jajanmu bantu mereka bergerak.</h2>
                <p className="mt-2 text-[11px] leading-4 text-white/80">Dukung Informatics Care 2026 lewat setiap pesanan.</p>
              </div>
              <Button variant="secondary" className="mt-3 min-h-9 w-full text-xs md:mt-0 md:min-w-60" onClick={() => setView("stand")}>
                Kenali BEM Fasilkom →
              </Button>
            </article>

            <div>
              <h2 className="font-[Poppins] text-[17px] font-semibold leading-[24px]">Lagi dekat kamu</h2>
              <p className="mt-1.5 text-[11px] leading-4 text-text-muted">Siap diambil di sekitar UPN Veteran Jatim</p>
              <div className="mt-3 space-y-3 md:grid md:grid-cols-2 md:gap-4 md:space-y-0 xl:grid-cols-3">
                {visibleProducts.map((product) => (
                  <ProductCard key={product.name} product={product} onClick={() => choose(product)} />
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {view === "stand" && (
        <>
          <DeviceStatusBar />
          <div className="mx-auto max-w-[390px] px-5 pt-3">
            <header className="flex h-11 items-center gap-3">
              <button type="button" onClick={() => setView("radar")} aria-label="Kembali ke Radar" className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-lg shadow-sm">
                ←
              </button>
              <h1 className="font-[Poppins] text-sm font-semibold">Detail stand</h1>
            </header>

            <section className="mt-6 rounded-[20px] bg-brand p-4 text-white">
              <p className="text-[9px] font-semibold tracking-wide">BEM FASILKOM</p>
              <h2 className="mt-3 font-[Poppins] text-[24px] font-bold leading-[29px] tracking-[-.4px]">
                Jajan sambil
                <br />
                berbagi kebaikan.
              </h2>
              <p className="mt-2 text-xs leading-4 text-white/85">Informatics Care 2026</p>
              <button type="button" onClick={() => setView("radar")} className="mt-3 rounded-full bg-[#DCF8DC] px-3 py-2 text-[9px] font-semibold text-[#1C2B27]">
                Online Sekarang
              </button>
            </section>

            <section className="mt-3.5 rounded-[20px] border border-border bg-surface p-4">
              <h2 className="font-[Poppins] text-base font-semibold leading-5">BEM Fasilkom</h2>
              <p className="mt-2.5 text-xs leading-4 text-text-muted">📍 Selasar GKB · UPN Veteran Jatim</p>
              <div className="mt-3 flex items-center justify-between gap-3 text-[11px] leading-4 text-text-muted">
                <span>Jam pengambilan</span>
                <span className="font-medium text-text-primary">10.00–15.00</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 text-[11px] leading-4 text-text-muted">
                <span>Dana terkumpul</span>
                <span className="font-semibold text-text-primary">Rp1.248.000</span>
              </div>
              <p className="mt-2.5 text-[10px] leading-[15px] text-text-muted">Setiap pembelian membantu aksi sosial mahasiswa.</p>
            </section>

            <section className="mt-3.5 pb-5">
              <h2 className="font-[Poppins] text-base font-semibold leading-6">Menu pilihanmu</h2>
              <div className="mt-3 space-y-3">
                {[products[0], products[2]].map((product) => (
                  <button
                    type="button"
                    key={product.name}
                    onClick={() => choose(product)}
                    className="flex min-h-[92px] w-full items-center gap-3 rounded-[20px] border border-border bg-surface p-3 text-left transition hover:shadow-[var(--shadow-card)]"
                  >
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg ${product.tone}`}>{product.icon}</span>
                    <span className="min-w-0 flex-1">
                      <strong className="block font-[Poppins] text-sm font-semibold leading-5">{product.name}</strong>
                      <span className="mt-0.5 block text-[10px] leading-4 text-text-muted">{product.name === "Dimsum ayam" ? "Ayam lembut · saus mentai · 4 pcs" : "Rice bowl · saus teriyaki"}</span>
                      <span className="mt-2 block text-xs font-semibold">{rupiah(product.price)}</span>
                    </span>
                    <span className="shrink-0 self-end pb-1 text-[9px] font-medium text-text-muted">{product.stock}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {view === "detail" && (
        <>
          <DeviceStatusBar />
          <div className="mx-auto max-w-[390px] px-5 pt-3 pb-28">
            <header className="flex h-11 items-center gap-3">
              <button type="button" onClick={() => setView(detailReturn)} aria-label="Kembali" className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-lg shadow-sm">
                ←
              </button>
              <h1 className="font-[Poppins] text-sm font-semibold">Detail menu</h1>
            </header>

            <section className="mt-6 flex h-[152px] flex-col items-center justify-center rounded-[20px] bg-[#FFF0DD]">
              <div className="text-[76px] leading-none">{selected.icon}</div>
              <p className="mt-3 text-[9px] font-semibold tracking-wide text-[#5A4327]">HANGAT • FRESH SETIAP HARI</p>
            </section>

            <div className="mt-3 flex items-center gap-3">
              <span className="rounded-full bg-[#DCF8DC] px-3 py-1.5 text-[9px] font-semibold text-[#1C2B27]">OPEN</span>
              <span className="text-[10px] text-text-muted">Banyak &gt;50%</span>
            </div>

            <section className="mt-2">
              <h2 className="font-[Poppins] text-[25px] font-bold leading-[31px] tracking-[-.5px]">{selected.name}</h2>
              <p className="mt-2 font-[Poppins] text-base font-semibold">{rupiah(selected.price)} / porsi</p>
              <p className="mt-3 text-xs leading-[18px] text-text-muted">
                {selected.name === "Dimsum ayam"
                  ? "4 dimsum ayam lembut dengan saus mentai gurih. Dibuat pagi ini oleh teman-teman BEM Fasilkom."
                  : selected.name === "Rice bowl teriyaki"
                    ? "Rice bowl dengan saus teriyaki, disiapkan oleh teman-teman BEM Fasilkom."
                    : `${selected.name} disiapkan fresh oleh teman-teman BEM Fasilkom.`}
              </p>
            </section>

            <section className="mt-3 rounded-[20px] border border-border bg-surface p-4">
              <h3 className="font-[Poppins] text-sm font-semibold">Ambil hari ini</h3>
              <p className="mt-2 text-xs leading-4 text-text-muted">Selasar GKB · 10.00–15.00</p>
              <p className="mt-2 text-[10px] leading-4 text-text-muted">Tersedia 32 dari 50 porsi</p>
            </section>

            <label className="mt-3 block rounded-xl border border-border bg-surface-low px-3 py-2.5">
              <span className="block text-[9px] font-medium text-text-muted">Catatan untuk panitia (opsional)</span>
              <input
                value={panitiaNote}
                onChange={(event) => setPanitiaNote(event.target.value)}
                placeholder="Contoh: saus dipisah, ya"
                className="mt-1 w-full bg-transparent text-xs text-text-primary outline-none placeholder:text-text-muted"
              />
            </label>
          </div>

          <div className="fixed bottom-0 left-1/2 z-50 w-full max-w-[390px] -translate-x-1/2 border-t border-border/60 bg-background px-5 py-4">
            <Button fullWidth className="min-h-11" onClick={() => setView("cart")}>
              Tambah {quantity} · {rupiah(selected.price * quantity)}
            </Button>
          </div>
        </>
      )}

      {view === "cart" && (
        <>
          <DeviceStatusBar />
          <div className="mx-auto max-w-[390px] px-5 pt-3 pb-28">
            <header className="flex h-11 items-center gap-3">
              <button type="button" onClick={() => setView("detail")} aria-label="Kembali" className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-lg shadow-sm">
                ←
              </button>
              <h1 className="font-[Poppins] text-sm font-semibold">Keranjangmu</h1>
            </header>

            <div className="mt-6 flex items-center justify-between">
              <h2 className="font-[Poppins] text-sm font-semibold">Sedikit jajan, banyak arti.</h2>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#C85A32] px-1.5 text-[10px] font-semibold text-white">{quantity}</span>
            </div>

            <section className="mt-3 rounded-[20px] border border-border bg-surface p-4">
              <h3 className="font-[Poppins] text-sm font-semibold">BEM Fasilkom</h3>
              <span className="mt-2 inline-flex rounded-full bg-[#DCF8DC] px-3 py-1.5 text-[9px] font-semibold text-[#1C2B27]">Online Sekarang</span>

              <article className="mt-3 rounded-[18px] border border-border bg-white p-3">
                <div className="flex items-start gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg ${selected.tone}`}>{selected.icon}</span>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-[Poppins] text-sm font-semibold leading-5">{selected.name}</h4>
                    <p className="text-[10px] leading-4 text-text-muted">
                      {quantity} porsi · {selected.name === "Dimsum ayam" ? "4 pcs" : selected.detail}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                  <span>{rupiah(selected.price * quantity)}</span>
                  <span className="text-[9px] font-medium text-text-muted">OPEN</span>
                </div>
              </article>

              {panitiaNote.trim() && <p className="mt-3 text-[10px] text-text-muted">Catatan: {panitiaNote}</p>}
              {!panitiaNote.trim() && <p className="mt-3 text-[10px] text-text-muted">Catatan: saus dipisah, ya</p>}

              <button type="button" onClick={() => choose(products.find((product) => product.name !== selected.name) ?? products[0])} className="mt-4 flex w-full items-center justify-center py-1 text-xs font-semibold">
                + Tambah menu
              </button>
            </section>

            <section className="mt-3 rounded-[20px] bg-[#D5E6E0] p-4">
              <h3 className="font-[Poppins] text-sm font-semibold">Ambil sendiri</h3>
              <p className="mt-2 text-xs leading-4 text-[#52625D]">Selasar GKB · Hari ini, 12.00–12.30</p>
            </section>

            <section className="mt-3 rounded-[20px] border border-border bg-surface p-4">
              <div className="flex justify-between gap-3 text-xs text-text-muted">
                <span>Subtotal menu</span>
                <span className="font-medium text-text-primary">{rupiah(selected.price * quantity)}</span>
              </div>
              <div className="mt-3 flex justify-between gap-3 text-xs text-text-muted">
                <span>Biaya layanan</span>
                <span className="font-medium text-text-primary">Rp1.000</span>
              </div>
              <hr className="my-3 border-border" />
              <div className="flex justify-between gap-3 text-xs font-semibold">
                <span className="text-text-muted">Total pembayaran</span>
                <span>{rupiah(total)}</span>
              </div>
            </section>
          </div>

          <div className="fixed bottom-0 left-1/2 z-50 w-full max-w-[390px] -translate-x-1/2 border-t border-border/60 bg-background px-5 py-4">
            <Button fullWidth className="min-h-11" onClick={() => setView("checkout")}>
              Lanjut checkout · {rupiah(total)}
            </Button>
          </div>
        </>
      )}

      {view === "checkout" && <CheckoutPage selected={selected} quantity={quantity} total={total} onBack={() => setView("cart")} onPay={() => setView("ticket")} />}

      {view === "ticket" && (
        <section className="mx-auto max-w-3xl p-5 text-center md:pt-10">
          <h1 className="font-[Poppins] text-2xl font-semibold">Kode pengambilan</h1>
          <article className="mt-5 rounded-[20px] bg-surface p-5">
            <Badge variant="success">Pembayaran berhasil</Badge>
            <p className="mt-6 text-sm text-text-muted">Tunjukkan kode ini ke panitia</p>
            <p className="mt-2 font-mono text-4xl font-bold tracking-[.12em]">DG-4821</p>
            <p className="mt-6 text-sm">
              {selected.name} × {quantity} · 10.00–11.00
            </p>
          </article>
          <Button fullWidth className="mt-5" onClick={() => setView("orders")}>
            Lihat pesanan saya
          </Button>
        </section>
      )}

      {view === "orders" && (
        <>
          <DeviceStatusBar />
          <div className="mx-auto max-w-[390px] px-5 pt-3 pb-24">
            <header className="flex h-11 items-center gap-3">
              <button type="button" onClick={() => setView("radar")} aria-label="Kembali ke radar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-lg shadow-sm">
                ←
              </button>
              <h1 className="font-[Poppins] text-sm font-semibold">Pesanan saya</h1>
            </header>

            <p className="mt-5 text-xs leading-5 text-[#52625D]">Kebaikanmu tercatat di sini.</p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setOrdersTab("latest")} className={`min-h-9 rounded-xl px-3 text-[11px] font-semibold ${ordersTab === "latest" ? "bg-[#D5E6E0] text-[#1C2B27]" : "bg-white text-[#1C2B27]"}`}>
                Pesanan terbaru
              </button>
              <button type="button" onClick={() => setOrdersTab("completed")} className={`min-h-9 rounded-xl px-3 text-[11px] font-semibold ${ordersTab === "completed" ? "bg-[#D5E6E0] text-[#1C2B27]" : "bg-white text-[#1C2B27]"}`}>
                Selesai
              </button>
            </div>

            {ordersTab === "latest" ? (
              <article className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold">#DG-2026-04821</p>
                  <Badge variant="success">APPROVED</Badge>
                </div>
                <h2 className="mt-3 font-[Poppins] text-base font-semibold">BEM Fasilkom</h2>
                <p className="mt-2 text-xs leading-5">
                  {quantity} × {selected.name}
                  {selected.name === "Dimsum ayam" ? " · 4 pcs" : ""}
                </p>
                <p className="mt-2 text-[10px] leading-4 text-[#52625D]">Hari ini · 12.00–12.30 · Selasar GKB</p>
                <hr className="my-3 border-[#E5E2DD]" />
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-[#52625D]">Total dibayar</span>
                  <span className="font-semibold text-[#1C2B27]">{rupiah(total)}</span>
                </div>
                <Button fullWidth className="mt-3 min-h-9" onClick={() => setView("ticket")}>
                  Tampilkan kode ambil
                </Button>
              </article>
            ) : (
              <article className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
                <p className="text-center text-xs leading-5 text-[#52625D]">Belum ada pesanan yang selesai.</p>
              </article>
            )}

            <section className="mt-3 rounded-[20px] bg-[#D5E6E0] p-4">
              <h2 className="font-[Poppins] text-base font-semibold">Jajanmu punya dampak.</h2>
              <p className="mt-2 text-xs leading-[17px] text-[#52625D]">Pesanan ini mendukung Informatics Care 2026. Satu langkah kecil untuk kampus yang lebih peduli.</p>
            </section>

            <button type="button" onClick={() => setView("radar")} className="mt-3 flex min-h-9 w-full items-center justify-center rounded-xl bg-white text-xs font-semibold text-[#1C2B27]">
              Cari jajanan lagi
            </button>
          </div>
        </>
      )}

      {(view === "favorites" || view === "account" || view === "orders") && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1C2B27]/35 px-5 py-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={view === "favorites" ? "Favoritmu" : view === "account" ? "Akun" : "Riwayat pesanan"}
            className="relative w-full max-w-[350px] max-h-[calc(100dvh-48px)] overflow-y-auto rounded-[24px] bg-white p-6 text-[#1C2B27] shadow-[0_20px_60px_rgba(28,43,38,.18)]"
          >
            <button type="button" onClick={() => setView("radar")} className="mx-auto flex min-h-8 items-center justify-center text-xs font-semibold">
              Tutup ×
            </button>

            {view === "favorites" && (
              <>
                <h1 className="mt-3 font-[Poppins] text-[20px] font-semibold leading-7">Favoritmu</h1>
                <p className="mt-2 text-xs leading-[18px] text-[#52625D]">Simpan rasa favorit, dukung organisasi pilihan.</p>
                <article className="mt-4 rounded-[20px] border border-[#E5E2DD] bg-white p-3.5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0DD] text-xl">🥟</span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-[Poppins] text-sm font-semibold leading-5">Dimsum ayam</h2>
                      <p className="mt-0.5 text-[10px] leading-4 text-[#52625D]">BEM Fasilkom · 4 pcs</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs font-semibold">
                    <span>Rp12.000</span>
                    <span className="text-[9px] font-medium text-[#52625D]">OPEN · 32 porsi</span>
                  </div>
                </article>
                <Button fullWidth className="mt-4 min-h-9 text-xs" onClick={() => setView("radar")}>
                  Lihat menu favorit
                </Button>
              </>
            )}

            {view === "account" && (
              <>
                <h1 className="mt-4 font-[Poppins] text-[20px] font-semibold leading-7">Hai, Nadia Putri</h1>
                <p className="mt-2 text-xs leading-5 text-[#52625D]">23081010042 · UPN Veteran Jatim</p>
                <Button fullWidth className="mt-3 min-h-9 text-xs" onClick={() => setView("radar")}>
                  Lanjut sebagai pembeli
                </Button>
                <Button fullWidth variant="secondary" className="mt-3 min-h-9 text-xs" onClick={() => setView("stand")}>
                  Portal panitia
                </Button>
                <Button fullWidth variant="secondary" className="mt-3 min-h-9 text-xs" onClick={() => setView("radar")}>
                  Portal admin
                </Button>
                <div className="mt-4 rounded-xl bg-[#D5E6E0] p-3 text-[10px] leading-[15px] text-[#52625D]">Perpindahan peran tersedia untuk menjelajahi prototipe. Akses nyata mengikuti izin akun.</div>
                <button type="button" onClick={() => setView("radar")} className="mt-4 flex min-h-9 w-full items-center justify-center text-xs font-semibold">
                  Keluar akun
                </button>
              </>
            )}

            {view === "orders" && (
              <>
                <h1 className="mt-3 font-[Poppins] text-[20px] font-semibold leading-7">Riwayat pesanan</h1>
                <p className="mt-2 text-xs leading-[18px] text-[#52625D]">Terima kasih sudah mendukung teman kampus.</p>
                <div className="mt-4 rounded-lg bg-[#DCF8DC] px-3 py-2 text-[9px] font-semibold text-[#1C2B27]">COMPLETED</div>
                <h2 className="mt-3 font-[Poppins] text-base font-semibold">#DG-2026-04650</h2>
                <p className="mt-2 text-xs leading-[18px]">Es kopi susu · HIMATIF</p>
                <p className="text-xs leading-[18px]">24 November 2026 · Rp11.000</p>
                <Button fullWidth className="mt-4 min-h-9 text-xs" onClick={() => setView("radar")}>
                  Jajan lagi
                </Button>
              </>
            )}
          </section>
        </div>
      )}

      {view !== "detail" && view !== "cart" && view !== "checkout" && view !== "favorites" && view !== "account" && view !== "orders" && <MobileNav active={view} navigate={setView} />}
    </main>
  );
}
