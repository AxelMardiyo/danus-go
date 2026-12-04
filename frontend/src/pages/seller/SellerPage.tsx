import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { useAuth } from "../../contexts/AuthContext";
import { QuotaRecommendationPanel } from "../P2Pages";
import {
  getSellerOrders, confirmSellerPayment, markOrderReady, completeSellerOrder, cancelSellerOrder,
  getSellerProducts, createSellerProduct, updateSellerProduct, addProductVariant, addProductPickup, removeProductVariant, removeProductPickup,
  getSellerSessions, createSellerSession, updateSellerSession, openSellerSession, closeSellerSession, deleteSellerSession,
  getSellerCash, exportSellerCashCsv,
  type SellerOrder, type OrderStatus, type SellerProduct, type SellerSession, type SellerCashRow,
} from "../../services/sellerService";

type SellerView = "dashboard" | "orders" | "pickup" | "products" | "sessions" | "cash";

const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

const statusLabel: Record<OrderStatus, string> = {
  PENDING: "Menunggu pembayaran",
  PAID: "Sudah dibayar",
  READY_TO_PICKUP: "Siap diambil",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const statusVariant = (status: OrderStatus) => {
  switch (status) {
    case "PENDING":
      return "warning";

    case "PAID":
    case "READY_TO_PICKUP":
    case "COMPLETED":
      return "success";

    case "CANCELLED":
      return "danger";
  }
};
const nav: { id: SellerView; label: string; icon: string }[] = [
  { id: "dashboard", label: "Ringkasan", icon: "▦" },
  { id: "orders", label: "Pesanan masuk", icon: "▤" },
  { id: "pickup", label: "Verifikasi pickup", icon: "✓" },
  { id: "products", label: "Produk", icon: "▧" },
  { id: "sessions", label: "Sesi jualan", icon: "◷" },
  { id: "cash", label: "Kas Danus", icon: "↗" },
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
  const { token, user } = useAuth();
  const location = useLocation();
  const initialView: SellerView = location.pathname === "/seller/produk" ? "products" : location.pathname === "/seller/sesi" ? "sessions" : location.pathname === "/seller/kas" ? "cash" : "dashboard";

  const [view, setView] = useState<SellerView>(initialView);
  const organizations = useMemo(() => user?.organisasi ?? [], [user?.organisasi]);
  const [organisasiId, setOrganisasiId] = useState<number>(() => user?.organisasi?.[0]?.id_organisasi ?? 0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!organisasiId && organizations.length) setOrganisasiId(organizations[0].id_organisasi);
  }, [organisasiId, organizations]);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [pickupCode, setPickupCode] = useState("");
  const [pickupMessage, setPickupMessage] = useState("");
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [sessions, setSessions] = useState<SellerSession[]>([]);
  const [cashRows, setCashRows] = useState<SellerCashRow[]>([]);
  const [productLoading, setProductLoading] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [cashLoading, setCashLoading] = useState(false);
  const [spotOptions, setSpotOptions] = useState<{ id_spot: number; nama_spot: string; patokan_lokasi?: string }[]>([]);
  const [productForm, setProductForm] = useState({ nama_produk: "", kategori: "MAKANAN_BERAT" as SellerProduct["kategori"], harga_modal: "", harga_jual: "", tipe_penjualan: "READY_STOCK" as SellerProduct["tipe_penjualan"], varian: "", pickup: "" });
  const [productMessage, setProductMessage] = useState("");
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [sessionForm, setSessionForm] = useState({ id_spot: "", tanggal_jualan: "", jam_mulai: "", jam_selesai: "" });
  const [selectedSessionProducts, setSelectedSessionProducts] = useState<number[]>([]);
  const [sessionQuotas, setSessionQuotas] = useState<Record<number, string>>({});
  const [preorderWindows, setPreorderWindows] = useState<Record<number, { buka: string; tutup: string }>>({});
  const [sessionMessage, setSessionMessage] = useState("");
  const [cashFilter, setCashFilter] = useState({ dari: "", sampai: "", group: "hari" as "hari" | "produk" | "sesi" });

  const loadOrders = useCallback(async () => {
    if (!token) return;
    if (!organisasiId) {
      setError("Akun seller belum memiliki organisasi aktif. Pastikan pengajuan seller sudah disetujui.");
      setOrders([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await getSellerOrders(token, organisasiId, { page: 1, limit: 50 });

      setOrders(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengambil data pesanan.");
    } finally {
      setLoading(false);
    }
  }, [token, organisasiId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadOrders();
  }, [loadOrders]);

  const loadProducts = useCallback(async () => {
    if (!token || !organisasiId) return;
    setProductLoading(true);
    try { const result = await getSellerProducts(token, organisasiId, 1, 50); setProducts(result.data); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat produk."); }
    finally { setProductLoading(false); }
  }, [token, organisasiId]);

  const loadSessions = useCallback(async () => {
    if (!token || !organisasiId) return;
    setSessionLoading(true);
    try { const result = await getSellerSessions(token, organisasiId, 1, 50); setSessions(result.data); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat sesi jualan."); }
    finally { setSessionLoading(false); }
  }, [token, organisasiId]);

  const loadCash = useCallback(async () => {
    if (!token || !organisasiId) return;
    setCashLoading(true);
    try { const result = await getSellerCash(token, organisasiId, cashFilter); setCashRows(result.data); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat kas Danus."); }
    finally { setCashLoading(false); }
  }, [token, organisasiId, cashFilter]);

  useEffect(() => {
    if (!token) return;
    fetch(`${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1"}/master/spot`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } })
      .then(async response => { const body = await response.json(); if (!response.ok) throw new Error(body?.error?.message ?? "Gagal memuat spot."); return body; })
      .then(body => setSpotOptions(Array.isArray(body) ? body : body.data ?? []))
      .catch(err => setError(err instanceof Error ? err.message : "Gagal memuat spot."));
  }, [token]);

  useEffect(() => { if (view === "products") void loadProducts(); }, [view, loadProducts]);
  useEffect(() => { if (view === "sessions") { void loadProducts(); void loadSessions(); } }, [view, loadProducts, loadSessions]);
  useEffect(() => { if (view === "cash") void loadCash(); }, [view, loadCash]);

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !organisasiId) return;
    const modal = Number(productForm.harga_modal), jual = Number(productForm.harga_jual);
    if (!productForm.nama_produk.trim() || !Number.isFinite(modal) || !Number.isFinite(jual) || modal < 0 || jual < modal) { setProductMessage("Nama produk dan harga valid wajib diisi; harga jual tidak boleh di bawah harga modal."); return; }
    setProductLoading(true); setProductMessage("");
    try {
      const payload = { nama_produk: productForm.nama_produk.trim(), kategori: productForm.kategori, harga_modal: modal, harga_jual: jual, tipe_penjualan: productForm.tipe_penjualan };
      if (editingProductId !== null) {
        await updateSellerProduct(token, organisasiId, editingProductId, payload);
        setProductMessage("Produk berhasil diperbarui.");
      } else {
        const created = await createSellerProduct(token, organisasiId, payload);
        const id = created.id_produk;
        for (const variant of productForm.varian.split(",").map(v => v.trim()).filter(Boolean)) await addProductVariant(token, organisasiId, id, variant);
        for (const method of productForm.pickup.split(",").map(v => v.trim()).filter(Boolean)) await addProductPickup(token, organisasiId, id, method);
        setProductMessage("Produk berhasil ditambahkan.");
      }
      setEditingProductId(null);
      setProductForm({ nama_produk: "", kategori: "MAKANAN_BERAT", harga_modal: "", harga_jual: "", tipe_penjualan: "READY_STOCK", varian: "", pickup: "" });
      await loadProducts();
    } catch (err) { setProductMessage(err instanceof Error ? err.message : "Gagal menambahkan produk."); }
    finally { setProductLoading(false); }
  }

  async function submitSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !organisasiId) return;
    if (!sessionForm.id_spot || !sessionForm.tanggal_jualan || !sessionForm.jam_mulai || !sessionForm.jam_selesai || !selectedSessionProducts.length) { setSessionMessage("Spot, tanggal, jam, dan minimal satu produk wajib dipilih."); return; }
    if (sessionForm.jam_selesai <= sessionForm.jam_mulai) { setSessionMessage("Jam selesai harus lebih akhir dari jam mulai."); return; }
    const items = selectedSessionProducts.map(id => {
      const product = products.find(p => p.id_produk === id);
      const quota = Number(sessionQuotas[id] ?? 0);
      const window = preorderWindows[id];
      if (product?.tipe_penjualan === "PRE_ORDER") return { id_produk: id, kuota_awal: quota, buka_pesan_pada: window?.buka ? `${window.buka}:00+07:00` : "", tutup_pesan_pada: window?.tutup ? `${window.tutup}:00+07:00` : "" };
      return { id_produk: id, kuota_awal: quota };
    }).filter(item => Number.isInteger(item.kuota_awal) && item.kuota_awal > 0);
    if (items.length !== selectedSessionProducts.length) { setSessionMessage("Kuota setiap produk harus berupa bilangan bulat lebih dari 0."); return; }
    if (items.some(item => "buka_pesan_pada" in item && (!item.buka_pesan_pada || !item.tutup_pesan_pada || item.tutup_pesan_pada <= item.buka_pesan_pada))) { setSessionMessage("Produk PRE_ORDER wajib memiliki jendela pesan valid (tutup setelah buka). Waktu menggunakan WIB."); return; }
    setSessionLoading(true); setSessionMessage("");
    try { await createSellerSession(token, organisasiId, { id_spot: Number(sessionForm.id_spot), tanggal_jualan: sessionForm.tanggal_jualan, jam_mulai: sessionForm.jam_mulai, jam_selesai: sessionForm.jam_selesai, items }); setSessionMessage("Sesi jualan berhasil dibuat."); setSelectedSessionProducts([]); setSessionQuotas({}); setPreorderWindows({}); await loadSessions(); }
    catch (err) { setSessionMessage(err instanceof Error ? err.message : "Gagal membuat sesi jualan."); }
    finally { setSessionLoading(false); }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesQuery = String(order.id_pesanan).toLowerCase().includes(query.toLowerCase()) || order.nama_buyer.toLowerCase().includes(query.toLowerCase()) || order.nim.toLowerCase().includes(query.toLowerCase());

      const matchesStatus = statusFilter === "ALL" || order.status_pesanan === statusFilter;

      return matchesQuery && matchesStatus;
    });
  }, [orders, query, statusFilter]);

  const pendingCount = orders.filter((order) => order.status_pesanan === "PENDING").length;

  const paidCount = orders.filter((order) => order.status_pesanan === "PAID").length;

  const readyCount = orders.filter((order) => order.status_pesanan === "READY_TO_PICKUP").length;

  const completedOrders = orders.filter((order) => order.status_pesanan === "COMPLETED");

  const totalRevenue = completedOrders.reduce((total, order) => total + order.total_bayar, 0);

  const handleOrderAction = async (order: SellerOrder, action: "payment" | "ready" | "complete" | "cancel"): Promise<boolean> => {
    if (!token || !organisasiId) {
      setError("Sesi login atau organisasi seller tidak ditemukan. Silakan login kembali atau pilih organisasi.");
      return false;
    }

    setActionLoading(order.id_pesanan);
    setError(null);

    try {
      switch (action) {
        case "payment":
          await confirmSellerPayment(token, organisasiId, order.id_pesanan);
          break;
        case "ready":
          await markOrderReady(token, organisasiId, order.id_pesanan);
          break;
        case "complete":
          await completeSellerOrder(token, organisasiId, order.id_pesanan, order.kode_pengambilan);
          break;
        case "cancel":
          await cancelSellerOrder(token, organisasiId, order.id_pesanan);
          break;
      }

      await loadOrders();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Aksi pesanan gagal dilakukan.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  const handlePickupVerification = async () => {
    const code = pickupCode.trim();

    if (!code) {
      setPickupMessage("Masukkan kode pickup terlebih dahulu.");
      return;
    }

    const order = orders.find((item) => item.kode_pengambilan.toLowerCase() === code.toLowerCase());

    if (!order) {
      setPickupMessage("Kode pickup tidak ditemukan.");
      return;
    }

    if (order.status_pesanan !== "READY_TO_PICKUP") {
      setPickupMessage(`Pesanan belum siap diambil. Status: ${statusLabel[order.status_pesanan]}`);
      return;
    }

    const success = await handleOrderAction(order, "complete");

    if (success) {
      setPickupCode("");
      setPickupMessage("Verifikasi pickup berhasil. Pesanan telah diselesaikan.");
    } else {
      setPickupMessage("Verifikasi pickup gagal. Periksa pesan error dan coba kembali.");
    }
  };

  const pageTitle: Record<SellerView, [string, string]> = {
    dashboard: ["Ringkasan penjualan", "Pantau pesanan dan aktivitas stand kamu."],
    orders: ["Pesanan masuk", "Kelola pesanan pembeli dan proses pengambilan."],
    pickup: ["Verifikasi pickup", "Masukkan kode pengambilan dari pembeli."],
    products: ["Manajemen produk", "Tambah produk, varian, dan metode pickup."],
    sessions: ["Manajemen sesi jualan", "Atur spot, jadwal, produk, dan kuota sesi."],
    cash: ["Kas Danus", "Rekap omzet, modal, dan laba dari pesanan COMPLETED."],
  };

  return (
    <div className="min-h-screen bg-background text-text-primary md:flex">
      <aside className="hidden w-[232px] shrink-0 flex-col bg-brand p-5 text-white md:flex">
        <div>
          <h1 className="font-[Poppins] text-2xl font-semibold">DanusGo</h1>
          <p className="mt-1 text-xs text-white/65">Portal panitia</p>
        </div>

        <div className="mt-8 rounded-2xl bg-white/10 p-4">
          <p className="font-semibold">Portal Seller</p>
          <p className="mt-1 text-xs text-white/65">{user?.nama ?? "Pengelola stand"}</p>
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

        <div className="mt-auto rounded-2xl bg-white/10 p-4 text-xs text-white/75">DanusGo Seller Dashboard</div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="flex h-[68px] items-center justify-between border-b border-border bg-surface px-5 md:px-8">
          <div className="font-[Poppins] font-semibold md:hidden">DanusGo · Seller</div>

          <p className="hidden text-sm text-text-muted md:block">DanusGo / Seller Dashboard</p>

          <div className="flex items-center gap-3">
            {organizations.length > 0 && (
              <label className="text-xs">
                <span className="sr-only">Organisasi aktif</span>
                <select value={organisasiId} onChange={(event) => setOrganisasiId(Number(event.target.value))} className="max-w-[190px] rounded-lg border border-border bg-surface px-2 py-2 text-xs">
                  {organizations.map((org) => (
                    <option key={org.id_organisasi} value={org.id_organisasi}>
                      {org.nama_organisasi}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="text-sm font-semibold">{user?.nama ?? "Seller"}</div>
          </div>
        </header>

        <section className="p-5 pb-24 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[Poppins] text-2xl font-semibold">{pageTitle[view][0]}</h1>
              <p className="mt-2 text-sm text-text-muted">{pageTitle[view][1]}</p>
            </div>

            <Button variant="secondary" onClick={() => void loadOrders()} disabled={loading}>
              {loading ? "Memuat..." : "Refresh"}
            </Button>
          </div>

          {error && <div className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

          {view === "dashboard" && (
            <>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Menunggu pembayaran" value={String(pendingCount)} note="Pesanan berstatus PENDING" />
                <Metric label="Sudah dibayar" value={String(paidCount)} note="Menunggu disiapkan" />
                <Metric label="Siap diambil" value={String(readyCount)} note="Menunggu pickup pembeli" />
                <Metric label="Pendapatan selesai" value={money(totalRevenue)} note="Dari pesanan COMPLETED" />
              </div>

              <Card className="mt-6" padding="none">
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                  <div>
                    <h2 className="font-[Poppins] font-semibold">Pesanan terbaru</h2>
                    <p className="mt-1 text-xs text-text-muted">Data pesanan dari backend</p>
                  </div>

                  <Button variant="secondary" size="sm" onClick={() => setView("orders")}>
                    Lihat semua
                  </Button>
                </div>

                <OrderTable orders={filteredOrders.slice(0, 5)} loading={loading} onAction={handleOrderAction} embedded />
              </Card>
            </>
          )}

          {view === "orders" && (
            <>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <Metric label="Pesanan baru" value={String(pendingCount)} note="Perlu diproses" />
                <Metric label="Sudah dibayar" value={String(paidCount)} note="Dalam antrean" />
                <Metric label="Siap diambil" value={String(readyCount)} note="Menunggu pembeli" />
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari ID pesanan, nama, atau NIM" className="min-h-11 flex-1 rounded-xl border border-border bg-surface px-4 text-sm" />

                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as OrderStatus | "ALL")} className="min-h-11 rounded-xl border border-border bg-surface px-4 text-sm">
                  <option value="ALL">Semua status</option>
                  <option value="PENDING">Menunggu pembayaran</option>
                  <option value="PAID">Sudah dibayar</option>
                  <option value="READY_TO_PICKUP">Siap diambil</option>
                  <option value="COMPLETED">Selesai</option>
                  <option value="CANCELLED">Dibatalkan</option>
                </select>
              </div>

              <OrderTable orders={filteredOrders} loading={loading} onAction={handleOrderAction} />
            </>
          )}

          {view === "pickup" && (
            <>
              <Card className="mt-6 max-w-xl">
                <h2 className="font-[Poppins] text-xl font-semibold">Verifikasi kode pickup</h2>

                <p className="mt-2 text-sm text-text-muted">Masukkan kode pengambilan yang ditunjukkan pembeli.</p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <input value={pickupCode} onChange={(e) => setPickupCode(e.target.value)} placeholder="Kode pickup" className="min-h-11 flex-1 rounded-xl border border-border px-4 font-mono text-lg" />

                  <Button onClick={() => void handlePickupVerification()} disabled={actionLoading !== null}>
                    Verifikasi
                  </Button>
                </div>

                {pickupMessage && <p className="mt-4 rounded-xl bg-surface-low p-4 text-sm">{pickupMessage}</p>}
              </Card>

              <Card className="mt-6 max-w-xl">
                <h2 className="font-[Poppins] font-semibold">Pesanan siap diambil</h2>

                <div className="mt-4 space-y-3">
                  {orders
                    .filter((order) => order.status_pesanan === "READY_TO_PICKUP")
                    .map((order) => (
                      <div key={order.id_pesanan} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                        <div>
                          <p className="text-sm font-semibold">Pesanan #{order.id_pesanan}</p>
                          <p className="text-xs text-text-muted">{order.nama_buyer}</p>
                        </div>

                        <Badge variant="success">READY_TO_PICKUP</Badge>
                      </div>
                    ))}
                </div>
              </Card>
            </>
          )}

          {view === "products" && (
            <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <Card><h2 className="font-[Poppins] text-lg font-semibold">Tambah produk</h2><form onSubmit={submitProduct} className="mt-4 space-y-3">
                <label className="block text-xs font-semibold">Nama produk<input required value={productForm.nama_produk} onChange={e => setProductForm(f => ({ ...f, nama_produk: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label>
                <label className="block text-xs font-semibold">Kategori<select value={productForm.kategori} onChange={e => setProductForm(f => ({ ...f, kategori: e.target.value as SellerProduct["kategori"] }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal"><option value="MAKANAN_BERAT">Makanan berat</option><option value="SNACK">Snack</option><option value="MINUMAN">Minuman</option><option value="MERCHANDISE">Merchandise</option></select></label>
                <div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold">Harga modal<input required type="number" min="0" value={productForm.harga_modal} onChange={e => setProductForm(f => ({ ...f, harga_modal: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label><label className="text-xs font-semibold">Harga jual<input required type="number" min="0" value={productForm.harga_jual} onChange={e => setProductForm(f => ({ ...f, harga_jual: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label></div>
                <label className="block text-xs font-semibold">Tipe penjualan<select value={productForm.tipe_penjualan} onChange={e => setProductForm(f => ({ ...f, tipe_penjualan: e.target.value as SellerProduct["tipe_penjualan"] }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal"><option value="READY_STOCK">Ready stock</option><option value="PRE_ORDER">Pre-order</option></select></label>
                <label className="block text-xs font-semibold">Varian (pisahkan dengan koma)<input value={productForm.varian} onChange={e => setProductForm(f => ({ ...f, varian: e.target.value }))} placeholder="Original, Pedas" className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label>
                <label className="block text-xs font-semibold">Metode pickup (pisahkan dengan koma)<input value={productForm.pickup} onChange={e => setProductForm(f => ({ ...f, pickup: e.target.value }))} placeholder="Ambil di stand, Titip" className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label>
                {productMessage && <p role="status" className="rounded-lg bg-surface-low p-3 text-sm">{productMessage}</p>}<div className="flex gap-2"><Button type="submit" fullWidth disabled={productLoading}>{productLoading ? "Menyimpan…" : editingProductId !== null ? "Simpan perubahan" : "Tambah produk"}</Button>{editingProductId !== null && <Button type="button" variant="secondary" onClick={() => { setEditingProductId(null); setProductForm({ nama_produk: "", kategori: "MAKANAN_BERAT", harga_modal: "", harga_jual: "", tipe_penjualan: "READY_STOCK", varian: "", pickup: "" }); }}>Batal</Button>}</div>
              </form></Card>
              <Card padding="none"><div className="border-b border-border px-5 py-4"><h2 className="font-[Poppins] font-semibold">Produk organisasi</h2><p className="mt-1 text-xs text-text-muted">{products.length} produk terdaftar</p></div><div className="overflow-x-auto"><table className="min-w-[650px] w-full text-left text-sm"><thead className="bg-surface-low text-xs text-text-muted"><tr>{["Produk", "Kategori", "Harga modal", "Harga jual", "Tipe", "Varian / pickup", "Aksi"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody>{productLoading && <tr><td colSpan={7} className="p-6 text-center">Memuat produk…</td></tr>}{!productLoading && !products.length && <tr><td colSpan={7} className="p-6 text-center text-text-muted">Belum ada produk organisasi.</td></tr>}{!productLoading && products.map(p => <tr key={p.id_produk} className="border-t border-border"><td className="px-4 py-3 font-semibold">{p.nama_produk}</td><td className="px-4 py-3">{p.kategori}</td><td className="px-4 py-3">{money(p.harga_modal)}</td><td className="px-4 py-3">{money(p.harga_jual)}</td><td className="px-4 py-3">{p.tipe_penjualan}</td><td className="px-4 py-3 text-xs"><div className="flex flex-wrap gap-1">{p.varian?.map(v => <span key={v.id_varian} className="inline-flex items-center gap-1 rounded-md bg-surface-low px-2 py-1">{v.nama_varian}<button type="button" title={`Hapus varian ${v.nama_varian}`} onClick={async () => { if (!token || !organisasiId || !confirm(`Hapus varian ${v.nama_varian}?`)) return; try { await removeProductVariant(token, organisasiId, p.id_produk, v.id_varian); await loadProducts(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal menghapus varian."); } }}>×</button></span>)}</div><div className="mt-1 flex flex-wrap gap-1">{p.pickup?.map(v => <span key={v.id_pickup} className="inline-flex items-center gap-1 rounded-md bg-surface-low px-2 py-1">{v.metode_pickup}<button type="button" title={`Hapus metode pickup ${v.metode_pickup}`} onClick={async () => { if (!token || !organisasiId || !confirm(`Hapus metode pickup ${v.metode_pickup}?`)) return; try { await removeProductPickup(token, organisasiId, p.id_produk, v.id_pickup); await loadProducts(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal menghapus pickup."); } }}>×</button></span>)}</div><div className="mt-2 flex gap-1"><Button size="sm" variant="secondary" onClick={async () => { if (!token || !organisasiId) return; const value = prompt("Nama varian baru"); if (!value?.trim()) return; try { await addProductVariant(token, organisasiId, p.id_produk, value.trim()); await loadProducts(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal menambahkan varian."); } }}>+ Varian</Button><Button size="sm" variant="secondary" onClick={async () => { if (!token || !organisasiId) return; const value = prompt("Metode pickup baru"); if (!value?.trim()) return; try { await addProductPickup(token, organisasiId, p.id_produk, value.trim()); await loadProducts(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal menambahkan pickup."); } }}>+ Pickup</Button></div></td><td className="px-4 py-3"><Button size="sm" variant="secondary" onClick={() => { setEditingProductId(p.id_produk); setProductForm({ nama_produk: p.nama_produk, kategori: p.kategori, harga_modal: String(p.harga_modal), harga_jual: String(p.harga_jual), tipe_penjualan: p.tipe_penjualan, varian: "", pickup: "" }); setProductMessage("Mode edit produk aktif."); }}>Edit</Button></td></tr>)}</tbody></table></div></Card>
            </div>
          )}

          {view === "sessions" && (
            <div className="mt-6 space-y-5">
              <Card><h2 className="font-[Poppins] text-lg font-semibold">Buat sesi jualan</h2><form onSubmit={submitSession} className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <label className="text-xs font-semibold">Spot<select required value={sessionForm.id_spot} onChange={e => setSessionForm(f => ({ ...f, id_spot: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal"><option value="">Pilih spot</option>{spotOptions.map(spot => <option key={spot.id_spot} value={spot.id_spot}>{spot.nama_spot}</option>)}</select></label>
                <label className="text-xs font-semibold">Tanggal jualan<input required type="date" value={sessionForm.tanggal_jualan} onChange={e => setSessionForm(f => ({ ...f, tanggal_jualan: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label>
                <label className="text-xs font-semibold">Jam mulai<input required type="time" value={sessionForm.jam_mulai} onChange={e => setSessionForm(f => ({ ...f, jam_mulai: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label>
                <label className="text-xs font-semibold">Jam selesai<input required type="time" value={sessionForm.jam_selesai} onChange={e => setSessionForm(f => ({ ...f, jam_selesai: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label>
                <div className="md:col-span-2 xl:col-span-4"><p className="text-xs font-semibold">Produk dan kuota awal</p><div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{products.map(p => <div key={p.id_produk} className="rounded-xl border border-border p-3 text-sm"><label className="flex items-center gap-3"><input type="checkbox" checked={selectedSessionProducts.includes(p.id_produk)} onChange={e => setSelectedSessionProducts(ids => e.target.checked ? [...ids, p.id_produk] : ids.filter(id => id !== p.id_produk))} /><span className="min-w-0 flex-1">{p.nama_produk}<span className="ml-2 text-[10px] text-text-muted">{p.tipe_penjualan}</span></span><input type="number" min="1" disabled={!selectedSessionProducts.includes(p.id_produk)} value={sessionQuotas[p.id_produk] ?? ""} onChange={e => setSessionQuotas(q => ({ ...q, [p.id_produk]: e.target.value }))} placeholder="Kuota" className="w-24 rounded-lg border border-border px-2 py-2 text-xs" /></label>{p.tipe_penjualan === "PRE_ORDER" && selectedSessionProducts.includes(p.id_produk) && <div className="mt-3 grid grid-cols-2 gap-2"><label className="text-[10px] font-semibold">Buka pesan<input type="datetime-local" value={preorderWindows[p.id_produk]?.buka ?? ""} onChange={e => setPreorderWindows(w => ({ ...w, [p.id_produk]: { ...w[p.id_produk], buka: e.target.value } }))} className="mt-1 w-full rounded-lg border border-border px-2 py-2 text-xs font-normal" /></label><label className="text-[10px] font-semibold">Tutup pesan<input type="datetime-local" value={preorderWindows[p.id_produk]?.tutup ?? ""} onChange={e => setPreorderWindows(w => ({ ...w, [p.id_produk]: { ...w[p.id_produk], tutup: e.target.value } }))} className="mt-1 w-full rounded-lg border border-border px-2 py-2 text-xs font-normal" /></label></div>}</div>)}</div></div>
                <div className="md:col-span-2 xl:col-span-4">{sessionMessage && <p role="status" className="mb-3 rounded-lg bg-surface-low p-3 text-sm">{sessionMessage}</p>}<Button type="submit" disabled={sessionLoading || !products.length}>{sessionLoading ? "Menyimpan…" : "Buat sesi"}</Button></div>
              </form></Card>
              <Card padding="none"><div className="border-b border-border px-5 py-4"><h2 className="font-[Poppins] font-semibold">Sesi organisasi</h2></div><div className="overflow-x-auto"><table className="min-w-[850px] w-full text-left text-sm"><thead className="bg-surface-low text-xs text-text-muted"><tr>{["ID", "Spot", "Tanggal", "Waktu", "Produk / kuota", "Status", "Aksi"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody>{sessionLoading && <tr><td colSpan={7} className="p-6 text-center">Memuat sesi…</td></tr>}{!sessionLoading && !sessions.length && <tr><td colSpan={7} className="p-6 text-center text-text-muted">Belum ada sesi jualan.</td></tr>}{!sessionLoading && sessions.map(session => <tr key={session.id_sesi} className="border-t border-border"><td className="px-4 py-3">#{session.id_sesi}</td><td className="px-4 py-3">{session.nama_spot ?? spotOptions.find(s => s.id_spot === session.id_spot)?.nama_spot ?? `Spot ${session.id_spot}`}</td><td className="px-4 py-3">{session.tanggal_jualan}</td><td className="px-4 py-3">{session.jam_mulai.slice(0,5)}–{session.jam_selesai.slice(0,5)}</td><td className="px-4 py-3 text-xs">{(session.produk ?? session.items ?? []).map(item => `${item.nama_produk ?? `Produk ${item.id_produk}`} (${item.kuota_sisa}/${item.kuota_awal})`).join(", ")}</td><td className="px-4 py-3"><Badge variant={session.status_sesi === "OPEN" ? "success" : session.status_sesi === "CLOSED" ? "danger" : "warning"}>{session.status_sesi}</Badge></td><td className="px-4 py-3"><div className="flex flex-wrap gap-2">{session.status_sesi === "UPCOMING" && <Button size="sm" onClick={async () => { if (!token || !organisasiId) return; try { await openSellerSession(token, organisasiId, session.id_sesi); await loadSessions(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal membuka sesi."); } }}>Buka</Button>}{session.status_sesi === "OPEN" && <Button size="sm" variant="secondary" onClick={async () => { if (!token || !organisasiId) return; try { await closeSellerSession(token, organisasiId, session.id_sesi); await loadSessions(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal menutup sesi."); } }}>Tutup</Button>}{session.status_sesi === "UPCOMING" && <Button size="sm" variant="secondary" onClick={async () => { if (!token || !organisasiId) return; const start = prompt("Jam mulai baru (HH:MM)", session.jam_mulai.slice(0,5)); if (!start) return; const end = prompt("Jam selesai baru (HH:MM)", session.jam_selesai.slice(0,5)); if (!end || end <= start) { setError("Jam selesai harus lebih akhir dari jam mulai."); return; } try { await updateSellerSession(token, organisasiId, session.id_sesi, { jam_mulai: start, jam_selesai: end }); await loadSessions(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal mengubah jadwal."); } }}>Edit jam</Button>}{(session.status_sesi === "UPCOMING" || session.status_sesi === "OPEN") && <Button size="sm" variant="secondary" onClick={async () => { if (!token || !organisasiId) return; const available = session.produk ?? session.items ?? []; if (!available.length) { setError("Data produk sesi belum tersedia untuk tambah kuota."); return; } const options = available.map(item => `${item.id_sesi_produk}: ${item.nama_produk ?? `Produk ${item.id_produk}`} (sisa ${item.kuota_sisa})`).join("\n"); const productId = Number(prompt(`ID sesi_produk yang akan ditambah kuotanya:\n${options}`)); if (!Number.isInteger(productId) || !available.some(item => item.id_sesi_produk === productId)) { setError("ID sesi_produk tidak valid."); return; } const amount = Number(prompt("Jumlah kuota tambahan (bilangan bulat positif)")); if (!Number.isInteger(amount) || amount <= 0) { setError("Jumlah kuota harus bilangan bulat positif."); return; } try { await updateSellerSession(token, organisasiId, session.id_sesi, { tambah_kuota: [{ id_sesi_produk: productId, jumlah: amount }] }); await loadSessions(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal menambah kuota."); } }}>Tambah kuota</Button>}{session.status_sesi === "UPCOMING" && <Button size="sm" variant="danger" onClick={async () => { if (!token || !organisasiId || !confirm("Hapus sesi yang belum memiliki pesanan?")) return; try { await deleteSellerSession(token, organisasiId, session.id_sesi); await loadSessions(); } catch(e) { setError(e instanceof Error ? e.message : "Gagal menghapus sesi."); } }}>Hapus</Button>}</div></td></tr>)}</tbody></table></div></Card>
              <QuotaRecommendationPanel />
            </div>
          )}

          {view === "cash" && (
            <div className="mt-6 space-y-5">
              <Card><div className="grid gap-3 md:grid-cols-4"><label className="text-xs font-semibold">Dari<input type="date" value={cashFilter.dari} onChange={e => setCashFilter(f => ({ ...f, dari: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label><label className="text-xs font-semibold">Sampai<input type="date" value={cashFilter.sampai} onChange={e => setCashFilter(f => ({ ...f, sampai: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal" /></label><label className="text-xs font-semibold">Kelompok<select value={cashFilter.group} onChange={e => setCashFilter(f => ({ ...f, group: e.target.value as typeof f.group }))} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3 text-sm font-normal"><option value="hari">Per hari</option><option value="produk">Per produk</option><option value="sesi">Per sesi</option></select></label><div className="flex items-end gap-2"><Button onClick={() => void loadCash()} disabled={cashLoading}>{cashLoading ? "Memuat…" : "Terapkan"}</Button><Button variant="secondary" onClick={async () => { if (!token || !organisasiId) return; try { const blob = await exportSellerCashCsv(token, organisasiId, cashFilter); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "kas-danus.csv"; anchor.click(); URL.revokeObjectURL(url); } catch(e) { setError(e instanceof Error ? e.message : "Ekspor CSV gagal."); } }}>Ekspor CSV</Button></div></div></Card>
              <div className="grid gap-3 sm:grid-cols-3"><Metric label="Omzet" value={money(cashRows.reduce((sum, row) => sum + row.omzet, 0))} note="Pesanan COMPLETED" /><Metric label="Modal" value={money(cashRows.reduce((sum, row) => sum + row.modal, 0))} note="Harga modal × jumlah" /><Metric label="Laba" value={money(cashRows.reduce((sum, row) => sum + row.laba, 0))} note="Omzet − modal" /></div>
              <Card padding="none"><div className="overflow-x-auto"><table className="min-w-[700px] w-full text-left text-sm"><thead className="bg-surface-low text-xs text-text-muted"><tr>{["Dimensi", "Jumlah item", "Omzet", "Modal", "Laba"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody>{cashLoading && <tr><td colSpan={5} className="p-6 text-center">Memuat rekap kas…</td></tr>}{!cashLoading && !cashRows.length && <tr><td colSpan={5} className="p-6 text-center text-text-muted">Belum ada transaksi COMPLETED pada filter ini.</td></tr>}{!cashLoading && cashRows.map((row, i) => <tr key={`${row.tanggal ?? row.nama_produk ?? row.nama_sesi}-${i}`} className="border-t border-border"><td className="px-4 py-3">{row.tanggal ?? row.nama_produk ?? row.nama_sesi ?? "—"}</td><td className="px-4 py-3">{row.jumlah_item ?? "—"}</td><td className="px-4 py-3">{money(row.omzet)}</td><td className="px-4 py-3">{money(row.modal)}</td><td className="px-4 py-3 font-semibold">{money(row.laba)}</td></tr>)}</tbody></table></div></Card>
            </div>
          )}

        </section>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-10 flex justify-around border-t border-border bg-surface p-2 md:hidden">
        {nav.map((item) => (
          <button key={item.id} onClick={() => setView(item.id)} className={`min-h-11 px-2 text-[10px] font-semibold ${view === item.id ? "text-brand" : "text-text-muted"}`}>
            <span>{item.icon}</span>
            <span className="ml-1">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function OrderTable({ orders, loading, onAction, embedded = false }: { orders: SellerOrder[]; loading: boolean; onAction: (order: SellerOrder, action: "payment" | "ready" | "complete" | "cancel") => Promise<boolean>; embedded?: boolean }) {
  return (
    <div className={embedded ? "" : "mt-5 overflow-hidden rounded-[20px] border border-border bg-surface"}>
      <div className="overflow-x-auto">
        <table className="min-w-[850px] w-full text-left text-sm">
          <thead className="bg-surface-low text-xs text-text-muted">
            <tr>
              <th className="px-5 py-3">ID pesanan</th>
              <th className="px-5 py-3">Pembeli</th>
              <th className="px-5 py-3">Tanggal jualan</th>
              <th className="px-5 py-3">Total</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Aksi</th>
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-text-muted">
                  Memuat data pesanan...
                </td>
              </tr>
            )}

            {!loading && orders.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-text-muted">
                  Tidak ada pesanan ditemukan.
                </td>
              </tr>
            )}

            {!loading &&
              orders.map((order) => (
                <tr key={order.id_pesanan} className="border-t border-border">
                  <td className="px-5 py-3 font-semibold">#{order.id_pesanan}</td>

                  <td className="px-5 py-3">
                    <p className="font-medium">{order.nama_buyer}</p>
                    <p className="text-xs text-text-muted">{order.nim}</p>
                  </td>

                  <td className="px-5 py-3">
                    <p>{order.tanggal_jualan}</p>
                    <p className="text-xs text-text-muted">
                      {order.jam_mulai} - {order.jam_selesai}
                    </p>
                  </td>

                  <td className="px-5 py-3 font-semibold">{money(order.total_bayar)}</td>

                  <td className="px-5 py-3">
                    <Badge variant={statusVariant(order.status_pesanan)}>{statusLabel[order.status_pesanan]}</Badge>
                  </td>

                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-2">
                      {order.status_pesanan === "PENDING" && (
                        <>
                          <Button variant="secondary" size="sm" onClick={() => void onAction(order, "payment")}>
                            Konfirmasi bayar
                          </Button>

                          <Button variant="outline" size="sm" onClick={() => void onAction(order, "cancel")}>
                            Batalkan
                          </Button>
                        </>
                      )}

                      {order.status_pesanan === "PAID" && (
                        <>
                          <Button variant="secondary" size="sm" onClick={() => void onAction(order, "ready")}>
                            Siapkan
                          </Button>

                          <Button variant="outline" size="sm" onClick={() => void onAction(order, "cancel")}>
                            Batalkan
                          </Button>
                        </>
                      )}

                      {order.status_pesanan === "READY_TO_PICKUP" && (
                        <Button variant="secondary" size="sm" onClick={() => void onAction(order, "complete")}>
                          Selesaikan
                        </Button>
                      )}

                      {order.status_pesanan === "COMPLETED" && <span className="text-xs text-text-muted">Selesai</span>}

                      {order.status_pesanan === "CANCELLED" && <span className="text-xs text-text-muted">Dibatalkan</span>}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
