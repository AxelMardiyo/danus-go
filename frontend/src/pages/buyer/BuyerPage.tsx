import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import CheckoutPage from "./CheckoutPage";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createBuyerOrder, getBuyerOrders, getRadar, cancelBuyerOrder, type BuyerOrder, type RadarSession, type RadarProduct, type PaymentMethod } from "../../services/buyerService";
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
  id_sesi_produk?: number;
  id_sesi?: number;
  nama_organisasi?: string;
  nama_spot?: string;
  kuota_sisa?: number;
  badge_kuota?: string;
  tanggal_jualan?: string;
  jam_mulai?: string;
  jam_selesai?: string;
  patokan_lokasi?: string;
  pickup?: { id_pickup: number; metode_pickup: string }[];
  varian?: { id_varian: number; nama_varian: string }[];
  kategori?: string;
  countdown?: string;
};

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
  const navigate = useNavigate();
  const { logout, token, user } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };
  const [view, setView] = useState<View>("radar");
  const [category, setCategory] = useState("Semua");
  const [facultyFilter, setFacultyFilter] = useState("");
  const [spotFilter, setSpotFilter] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [sort, setSort] = useState<"tutup" | "kuota">("tutup");
  const [facultyOptions, setFacultyOptions] = useState<{ id_fakultas: number; nama_fakultas: string }[]>([]);
  const [spotOptions, setSpotOptions] = useState<{ id_spot: number; nama_spot: string }[]>([]);
  const [cartItems, setCartItems] = useState<{ product: Product; quantity: number; id_varian?: number; id_pickup?: number }[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<number | undefined>(undefined);
  const [selected, setSelected] = useState<Product>({ icon: "🍱", name: "", detail: "", price: 0, stock: "", kind: "Makanan", tone: "bg-[#ffede8]" });
  const [quantity, setQuantity] = useState(1);
  const [detailReturn, setDetailReturn] = useState<View>("radar");
  const [ordersTab, setOrdersTab] = useState<"latest" | "completed">("latest");
  const [sessions, setSessions] = useState<RadarSession[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<BuyerOrder[]>([]);
  const [buyerLoading, setBuyerLoading] = useState(false);
  const [buyerError, setBuyerError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<BuyerOrder | null>(null);

  const handleOpenOrderDetail = (idPesanan: number) => {
    navigate(`/pesanan/${idPesanan}`);
  };
  const refreshBuyerData = useCallback(async () => {
    if (!token) return;
    setBuyerLoading(true);
    setBuyerError(null);
    try {
      const [radarResult, ordersResult] = await Promise.all([
        getRadar(token, {
          sort,
          id_fakultas: facultyFilter ? Number(facultyFilter) : undefined,
          id_spot: spotFilter ? Number(spotFilter) : undefined,
          kategori: category === "Semua" ? undefined : category,
          harga_min: priceMin ? Number(priceMin) : undefined,
          harga_max: priceMax ? Number(priceMax) : undefined,
          page: 1,
          limit: 50,
        }),
        getBuyerOrders(token, { page: 1, limit: 50 }),
      ]);
      setSessions(radarResult.data ?? []);
      setBuyerOrders(ordersResult.data ?? []);
    } catch (err) {
      setBuyerError(err instanceof Error ? err.message : "Gagal memuat data Buyer.");
    } finally {
      setBuyerLoading(false);
    }
  }, [token, sort, facultyFilter, spotFilter, category, priceMin, priceMax]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshBuyerData();
    const interval = window.setInterval(() => {
      void refreshBuyerData();
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [refreshBuyerData]);
  useEffect(() => {
    if (!token) return;
    let active = true;
    const loadMasters = async () => {
      try {
        const [fRes, sRes] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1"}/master/fakultas`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }),
          fetch(`${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1"}/master/spot`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }),
        ]);
        const [fBody, sBody] = await Promise.all([fRes.json(), sRes.json()]);
        if (!fRes.ok || !sRes.ok) throw new Error("Gagal memuat filter data master.");
        const fData = Array.isArray(fBody) ? fBody : (fBody.data ?? []);
        const sData = Array.isArray(sBody) ? sBody : (sBody.data ?? []);
        if (active) {
          setFacultyOptions(fData);
          setSpotOptions(sData);
        }
      } catch (err) {
        if (active) setBuyerError(err instanceof Error ? err.message : "Gagal memuat filter.");
      }
    };
    void loadMasters();
    return () => {
      active = false;
    };
  }, [token]);
  const visibleProducts = useMemo(
    () =>
      sessions.flatMap((session) =>
        session.produk.map(
          (item: RadarProduct) =>
            ({
              icon: item.kategori === "MINUMAN" ? "☕" : item.kategori === "MERCHANDISE" ? "🎁" : "🍱",
              name: item.nama_produk,
              detail: `${session.nama_organisasi} · ${session.nama_spot} · ${session.tanggal_jualan} ${session.jam_mulai.slice(0, 5)}–${session.jam_selesai.slice(0, 5)}`,
              price: Number(item.harga_jual),
              stock: `${item.kuota_sisa <= 0 ? "Habis" : item.kuota_sisa} tersisa · ${item.kuota_sisa <= 0 ? "Habis" : item.kuota_awal && item.kuota_sisa / item.kuota_awal > 0.5 ? "Banyak" : item.kuota_awal && item.kuota_sisa / item.kuota_awal < 0.2 ? "Menipis" : "Sedang"} · ${(() => {
                const ms = new Date(`${session.tanggal_jualan}T${session.jam_selesai}`).getTime() - Date.now();
                if (ms <= 0) return "Sesi selesai";
                const m = Math.floor(ms / 60000);
                return `Tutup ${Math.floor(m / 60)}j ${m % 60}m lagi`;
              })()}`,
              kind: item.kategori === "MINUMAN" ? ("Minuman" as const) : ("Makanan" as const),
              tone: item.kategori === "MINUMAN" ? "bg-[#d5e6e0]" : item.kategori === "MERCHANDISE" ? "bg-[#eee4ff]" : "bg-[#ffede8]",
              id_sesi_produk: item.id_sesi_produk,
              id_sesi: session.id_sesi,
              nama_organisasi: session.nama_organisasi,
              nama_spot: session.nama_spot,
              kuota_sisa: item.kuota_sisa,
              badge_kuota: (() => {
                const ratio = item.kuota_awal ? item.kuota_sisa / item.kuota_awal : 0;
                return item.kuota_sisa <= 0 ? "Habis" : ratio > 0.5 ? "Banyak" : ratio < 0.2 ? "Menipis" : "Sedang";
              })(),
              countdown: (() => {
                const closeAt = new Date(`${session.tanggal_jualan}T${session.jam_selesai}`);
                const remaining = closeAt.getTime() - Date.now();
                if (remaining <= 0) return "Sesi selesai";
                const minutes = Math.floor(remaining / 60000);
                return `Tutup ${Math.floor(minutes / 60)}j ${minutes % 60}m lagi`;
              })(),
              tanggal_jualan: session.tanggal_jualan,
              jam_mulai: session.jam_mulai,
              jam_selesai: session.jam_selesai,
              patokan_lokasi: session.patokan_lokasi,
              pickup: item.pickup ?? [],
              varian: item.varian ?? [],
              kategori: item.kategori,
            }) as Product,
        ),
      ),
    [sessions],
  ).filter((product) => (category === "Semua" || product.kategori === category) && (priceMin === "" || product.price >= Number(priceMin)) && (priceMax === "" || product.price <= Number(priceMax)));

  const choose = (product: Product) => {
    if (cartItems.length && cartItems[0].product.id_sesi !== product.id_sesi) {
      const clear = window.confirm("Keranjang hanya boleh berisi produk dari satu sesi. Kosongkan keranjang dan pindah sesi?");
      if (!clear) return;
      setCartItems([]);
    }
    setDetailReturn(view);
    setSelected(product);
    setQuantity(1);
    setSelectedVariantId(product.varian?.[0]?.id_varian);
    setView("detail");
  };
  const cartSubtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const cartTotal = cartSubtotal + 1000;

  const handleCreateOrder = async (method: PaymentMethod, pickupByItem: Record<string, number | null>) => {
    if (!token || !cartItems.length || !cartItems[0].product.id_sesi) {
      setBuyerError("Produk belum terhubung ke sesi backend. Muat ulang Radar dan pilih produk dari sesi aktif.");
      return;
    }
    if (cartItems.some((item) => (item.product.pickup?.length ?? 0) > 0 && pickupByItem[`${item.product.id_sesi_produk}-${item.id_varian ?? ""}`] == null)) {
      setBuyerError("Pilih metode pickup untuk setiap item terlebih dahulu.");
      return;
    }
    setBuyerLoading(true);
    setBuyerError(null);
    try {
      const order = await createBuyerOrder(token, {
        id_sesi: cartItems[0].product.id_sesi!,
        metode_bayar: method,
        items: cartItems.map((item) => ({
          id_sesi_produk: item.product.id_sesi_produk!,
          jumlah: item.quantity,
          ...(item.id_varian !== undefined ? { id_varian: item.id_varian } : {}),
          ...(pickupByItem[`${item.product.id_sesi_produk}-${item.id_varian ?? ""}`] != null ? { id_pickup: pickupByItem[`${item.product.id_sesi_produk}-${item.id_varian ?? ""}`]! } : {}),
        })),
      });
      setCreatedOrder(order);
      setCartItems([]);
      await refreshBuyerData();
      setView("ticket");
    } catch (err) {
      setBuyerError(err instanceof Error ? err.message : "Checkout gagal membuat pesanan.");
    } finally {
      setBuyerLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-background pb-[76px] text-text-primary md:pb-28">
      {view === "radar" && (
        <>
          <DeviceStatusBar />
          <header className="mx-auto rounded-b-[28px] bg-surface px-5 pb-5 pt-3 shadow-[0_6px_10px_rgba(28,43,38,.06)] md:mt-6 md:max-w-6xl md:rounded-[28px] md:px-10 md:py-8">
            <p className="text-sm leading-5 text-text-muted">Hai, {user?.nama ?? "Mahasiswa"} 👋</p>
            <h1 className="mt-2 font-[Poppins] text-[28px] font-bold leading-[34px] tracking-[-.5px]">Mau nyemil apa?</h1>
            <p className="mt-2 text-xs leading-5 text-text-muted">Jajan kecilmu, dampak besarnya.</p>
            <button type="button" onClick={() => void refreshBuyerData()} disabled={buyerLoading} className="mt-2 text-xs font-semibold text-brand">
              {buyerLoading ? "Memuat data..." : "Refresh Radar & pesanan"}
            </button>
            {buyerError && (
              <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">
                {buyerError}
              </p>
            )}
            <button type="button" className="mt-4 flex min-h-10 w-full items-center rounded-xl bg-surface-low px-4 text-xs font-medium text-text-muted transition hover:bg-brand-container hover:text-brand md:max-w-xl">
              <span aria-hidden="true" className="mr-2 text-base">
                ⌕
              </span>
              Cari menu atau organisasi
            </button>
          </header>

          <section className="mx-auto space-y-4 px-5 pb-5 pt-4 md:max-w-6xl md:space-y-6 md:px-10 md:py-8">
            <div className="grid grid-cols-3 gap-2 md:max-w-xl">
              {["Semua", "MAKANAN_BERAT", "SNACK", "MINUMAN", "MERCHANDISE"].map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setCategory(item)}
                  className={`min-h-10 rounded-xl px-2 text-xs font-semibold transition ${category === item ? "bg-brand-container text-brand" : "bg-surface text-text-muted hover:bg-surface-low"}`}
                >
                  {item === "MAKANAN_BERAT" ? "Makanan berat" : item === "SNACK" ? "Snack" : item === "MINUMAN" ? "Minuman" : item === "MERCHANDISE" ? "Merchandise" : item}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-surface p-3 md:grid-cols-5">
              <label className="text-[10px] font-semibold text-text-muted">
                Fakultas
                <select value={facultyFilter} onChange={(e) => setFacultyFilter(e.target.value)} className="mt-1 min-h-9 w-full rounded-lg border border-border bg-white px-2 text-xs">
                  <option value="">Semua</option>
                  {facultyOptions.map((f) => (
                    <option key={f.id_fakultas} value={f.id_fakultas}>
                      {f.nama_fakultas}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[10px] font-semibold text-text-muted">
                Spot
                <select value={spotFilter} onChange={(e) => setSpotFilter(e.target.value)} className="mt-1 min-h-9 w-full rounded-lg border border-border bg-white px-2 text-xs">
                  <option value="">Semua</option>
                  {spotOptions.map((sp) => (
                    <option key={sp.id_spot} value={sp.id_spot}>
                      {sp.nama_spot}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[10px] font-semibold text-text-muted">
                Harga minimum
                <input type="number" min="0" value={priceMin} onChange={(e) => setPriceMin(e.target.value)} placeholder="Rp 0" className="mt-1 min-h-9 w-full rounded-lg border border-border bg-white px-2 text-xs" />
              </label>
              <label className="text-[10px] font-semibold text-text-muted">
                Harga maksimum
                <input type="number" min="0" value={priceMax} onChange={(e) => setPriceMax(e.target.value)} placeholder="Tanpa batas" className="mt-1 min-h-9 w-full rounded-lg border border-border bg-white px-2 text-xs" />
              </label>
              <label className="text-[10px] font-semibold text-text-muted">
                Urutkan
                <select value={sort} onChange={(e) => setSort(e.target.value as "tutup" | "kuota")} className="mt-1 min-h-9 w-full rounded-lg border border-border bg-white px-2 text-xs">
                  <option value="tutup">Tutup terdekat</option>
                  <option value="kuota">Sisa kuota</option>
                </select>
              </label>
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
                  <ProductCard key={`${product.id_sesi}-${product.id_sesi_produk}`} product={product} onClick={() => choose(product)} />
                ))}
                {!buyerLoading && visibleProducts.length === 0 && <p className="rounded-xl bg-surface p-4 text-sm text-text-muted">Belum ada sesi atau produk yang tersedia pada Radar.</p>}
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
                {visibleProducts.map((product) => (
                  <button
                    type="button"
                    key={product.name}
                    onClick={() => choose(product)}
                    className="flex min-h-[92px] w-full items-center gap-3 rounded-[20px] border border-border bg-surface p-3 text-left transition hover:shadow-[var(--shadow-card)]"
                  >
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg ${product.tone}`}>{product.icon}</span>
                    <span className="min-w-0 flex-1">
                      <strong className="block font-[Poppins] text-sm font-semibold leading-5">{product.name}</strong>
                      <span className="mt-0.5 block text-[10px] leading-4 text-text-muted">{product.detail}</span>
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

            {selected.varian?.length ? (
              <section className="mt-3 rounded-[20px] border border-border bg-surface p-4">
                <h3 className="font-[Poppins] text-sm font-semibold">Pilih varian</h3>
                <select value={selectedVariantId ?? ""} onChange={(e) => setSelectedVariantId(e.target.value ? Number(e.target.value) : undefined)} className="mt-2 min-h-10 w-full rounded-lg border border-border bg-white px-3 text-xs">
                  {selected.varian.map((v) => (
                    <option key={v.id_varian} value={v.id_varian}>
                      {v.nama_varian}
                    </option>
                  ))}
                </select>
              </section>
            ) : null}
            <section className="mt-3 rounded-[20px] border border-border bg-surface p-4">
              <h3 className="font-[Poppins] text-sm font-semibold">Ambil hari ini</h3>
              <p className="mt-2 text-xs leading-4 text-text-muted">
                {selected.nama_spot ?? "Lokasi pickup"} · {selected.detail.split(" · ").at(-1) ?? "Jam sesi"}
              </p>
              <p className="mt-2 text-[10px] leading-4 text-text-muted">
                Kuota tersisa: {selected.kuota_sisa ?? "—"} · {selected.badge_kuota ?? "Status kuota"}
              </p>
            </section>
          </div>

          <div className="fixed bottom-0 left-1/2 z-50 w-full max-w-[390px] -translate-x-1/2 border-t border-border/60 bg-background px-5 py-4">
            <Button
              fullWidth
              className="min-h-11"
              onClick={() => {
                const existing = cartItems.find((item) => item.product.id_sesi_produk === selected.id_sesi_produk && item.id_varian === selectedVariantId);
                const cap = selected.kuota_sisa ?? 9999;
                setCartItems(
                  existing
                    ? cartItems.map((item) => (item === existing ? { ...item, quantity: Math.min(cap, item.quantity + quantity) } : item))
                    : [...cartItems, { product: selected, quantity: Math.min(cap, quantity), ...(selectedVariantId !== undefined ? { id_varian: selectedVariantId } : {}) }],
                );
                setView("cart");
              }}
            >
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
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#C85A32] px-1.5 text-[10px] font-semibold text-white">{cartItems.reduce((n, item) => n + item.quantity, 0)}</span>
            </div>
            <section className="mt-3 rounded-[20px] border border-border bg-surface p-4">
              <h3 className="font-[Poppins] text-sm font-semibold">{cartItems[0]?.product.nama_organisasi ?? "Organisasi"}</h3>
              {cartItems.map((item, idx) => (
                <article key={`${item.product.id_sesi_produk}-${item.id_varian ?? ""}`} className="mt-3 rounded-[18px] border border-border bg-white p-3">
                  <div className="flex items-start gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-2xl text-lg ${item.product.tone}`}>{item.product.icon}</span>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-[Poppins] text-sm font-semibold">{item.product.name}</h4>
                      <p className="text-[10px] text-text-muted">
                        {item.quantity} porsi · {item.product.nama_spot} · {item.product.jam_mulai?.slice(0, 5)}–{item.product.jam_selesai?.slice(0, 5)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                    <span>{rupiah(item.product.price * item.quantity)}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Kurangi jumlah"
                        onClick={() => setCartItems(cartItems.flatMap((entry, i) => (i !== idx ? [entry] : entry.quantity > 1 ? [{ ...entry, quantity: entry.quantity - 1 }] : [])))}
                        className="rounded-md border px-2 py-1"
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Tambah jumlah"
                        disabled={item.quantity >= (item.product.kuota_sisa ?? 9999)}
                        onClick={() => setCartItems(cartItems.map((entry, i) => (i === idx ? { ...entry, quantity: entry.quantity + 1 } : entry)))}
                        className="rounded-md border px-2 py-1 disabled:opacity-40"
                      >
                        +
                      </button>
                      <button type="button" onClick={() => setCartItems(cartItems.filter((_, i) => i !== idx))} className="ml-1 text-red-600">
                        Hapus
                      </button>
                    </div>
                  </div>
                </article>
              ))}
              <button type="button" onClick={() => setView("radar")} className="mt-4 flex w-full justify-center py-1 text-xs font-semibold">
                + Cari menu lain di Radar
              </button>
            </section>
            {cartItems[0] && (
              <section className="mt-3 rounded-[20px] bg-[#D5E6E0] p-4">
                <h3 className="font-[Poppins] text-sm font-semibold">Ambil sendiri</h3>
                <p className="mt-2 text-xs text-[#52625D]">
                  {cartItems[0].product.nama_spot} · {cartItems[0].product.tanggal_jualan} · {cartItems[0].product.jam_mulai?.slice(0, 5)}–{cartItems[0].product.jam_selesai?.slice(0, 5)}
                </p>
              </section>
            )}
            <section className="mt-3 rounded-[20px] border border-border bg-surface p-4">
              <div className="flex justify-between text-xs text-text-muted">
                <span>Subtotal menu</span>
                <span className="font-medium text-text-primary">{rupiah(cartSubtotal)}</span>
              </div>
              <div className="mt-3 flex justify-between text-xs text-text-muted">
                <span>Biaya layanan</span>
                <span className="font-medium text-text-primary">Rp1.000</span>
              </div>
              <hr className="my-3 border-border" />
              <div className="flex justify-between text-xs font-semibold">
                <span>Total pembayaran</span>
                <span>{rupiah(cartTotal)}</span>
              </div>
            </section>
          </div>

          <div className="fixed bottom-0 left-1/2 z-50 w-full max-w-[390px] -translate-x-1/2 border-t border-border/60 bg-background px-5 py-4">
            <Button fullWidth className="min-h-11" disabled={!cartItems.length} onClick={() => setView("checkout")}>
              Lanjut checkout · {rupiah(cartTotal)}
            </Button>
          </div>
        </>
      )}

      {view === "checkout" && <CheckoutPage items={cartItems} user={user} total={cartTotal} onBack={() => setView("cart")} onPay={(method, pickupMap) => void handleCreateOrder(method, pickupMap)} />}

      {view === "ticket" && (
        <section className="mx-auto max-w-3xl p-5 text-center md:pt-10">
          <h1 className="font-[Poppins] text-2xl font-semibold">Kode pengambilan</h1>
          <article className="mt-5 rounded-[20px] bg-surface p-5">
            <Badge variant={createdOrder?.status_pesanan === "PAID" ? "success" : "warning"}>{createdOrder?.status_pesanan ?? "PENDING"}</Badge>
            <p className="mt-6 text-sm text-text-muted">Tunjukkan kode ini ke panitia</p>
            <p className="mt-2 font-mono text-4xl font-bold tracking-[.12em]">{createdOrder?.kode_pengambilan ?? "—"}</p>
            <p className="mt-6 text-sm">
              {cartItems.length ? `${cartItems.length} item` : "Pesanan"} · Pesanan #{createdOrder?.id_pesanan ?? "—"}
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

            {buyerError && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">
                {buyerError}
              </p>
            )}
            {(ordersTab === "latest" ? buyerOrders.filter((order) => !["COMPLETED", "CANCELLED"].includes(order.status_pesanan)) : buyerOrders.filter((order) => order.status_pesanan === "COMPLETED")).map((order) => (
              <article key={order.id_pesanan} className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold">Pesanan #{order.id_pesanan}</p>
                  <Badge variant={order.status_pesanan === "COMPLETED" ? "success" : order.status_pesanan === "CANCELLED" ? "danger" : "warning"}>{order.status_pesanan}</Badge>
                </div>
                <p className="mt-2 text-xs text-[#52625D]">
                  {new Date(order.waktu_pesan).toLocaleString("id-ID")} · {order.metode_bayar}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs font-semibold">
                  <span>Total pembayaran</span>
                  <span>{rupiah(order.total_bayar)}</span>
                </div>
                <p className="mt-2 font-mono text-lg font-bold tracking-wider">Kode pickup: {order.kode_pengambilan}</p>
                <Button fullWidth variant="secondary" className="mt-3 min-h-9" onClick={() => void handleOpenOrderDetail(order.id_pesanan)}>
                  Buka halaman detail pesanan
                </Button>
                {order.status_pesanan === "PENDING" && (
                  <Button
                    fullWidth
                    variant="secondary"
                    className="mt-3 min-h-9"
                    onClick={async () => {
                      if (!token) return;
                      try {
                        await cancelBuyerOrder(token, order.id_pesanan);
                        await refreshBuyerData();
                      } catch (err) {
                        setBuyerError(err instanceof Error ? err.message : "Pembatalan gagal.");
                      }
                    }}
                  >
                    Batalkan pesanan
                  </Button>
                )}
              </article>
            ))}
            {!buyerLoading && (ordersTab === "latest" ? buyerOrders.filter((order) => !["COMPLETED", "CANCELLED"].includes(order.status_pesanan)) : buyerOrders.filter((order) => order.status_pesanan === "COMPLETED")).length === 0 && (
              <article className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
                <p className="text-center text-xs leading-5 text-[#52625D]">Tidak ada pesanan pada kategori ini.</p>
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

      {(view === "favorites" || view === "account") && (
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
                <h1 className="mt-4 font-[Poppins] text-[20px] font-semibold leading-7">Hai, {user?.nama ?? "Mahasiswa"}</h1>
                <p className="mt-2 text-xs leading-5 text-[#52625D]">{user?.nim ?? "NIM"} · UPN Veteran Jatim</p>
                <Button fullWidth className="mt-3 min-h-9 text-xs" onClick={() => setView("radar")}>
                  Lanjut sebagai pembeli
                </Button>
                <Button fullWidth variant="secondary" className="mt-3 min-h-9 text-xs" onClick={() => navigate("/profil")}>
                  Profil saya
                </Button>
                <Button fullWidth variant="secondary" className="mt-3 min-h-9 text-xs" onClick={() => navigate("/ajukan-seller")}>
                  Ajukan jadi seller
                </Button>
                <Button fullWidth variant="secondary" className="mt-3 min-h-9 text-xs" onClick={() => navigate("/seller")}>
                  Portal panitia
                </Button>
                <Button fullWidth variant="secondary" className="mt-3 min-h-9 text-xs" onClick={() => navigate("/admin/olap")}>
                  Portal admin
                </Button>
                <div className="mt-4 rounded-xl bg-[#D5E6E0] p-3 text-[10px] leading-[15px] text-[#52625D]">Perpindahan peran tersedia untuk menjelajahi prototipe. Akses nyata mengikuti izin akun.</div>
                <button type="button" onClick={handleLogout} className="mt-4 flex min-h-9 w-full items-center justify-center text-xs font-semibold">
                  Keluar akun
                </button>
              </>
            )}
          </section>
        </div>
      )}


      {view !== "detail" && view !== "cart" && view !== "checkout" && view !== "favorites" && view !== "account" && view !== "orders" && <MobileNav active={view} navigate={setView} />}
    </main>
  );
}
