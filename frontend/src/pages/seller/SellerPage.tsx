import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import Drawer from "../../components/ui/Drawer";
import ExportButtons from "../../components/ui/ExportButtons";
import Icon, { type IconName } from "../../components/ui/Icon";
import PaginationBar from "../../components/ui/PaginationBar";
import ProductThumb from "../../components/ui/ProductThumb";
import { SkeletonTableRows } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toastContext";
import { useAuth } from "../../contexts/AuthContext";
import { downloadBlob, exportToCsv, exportToXlsx } from "../../utils/exportData";
import { QuotaRecommendationPanel } from "../P2Pages";
import {
  getSellerOrders, confirmSellerPayment, markOrderReady, completeSellerOrder, cancelSellerOrder,
  getSellerProducts, createSellerProduct, updateSellerProduct, uploadSellerProductPhoto, addProductVariant, addProductPickup, removeProductVariant, removeProductPickup,
  getSellerSessions, createSellerSession, updateSellerSession, openSellerSession, closeSellerSession, deleteSellerSession,
  getSellerCash, exportSellerCashCsv, uploadSellerQris, removeSellerQris,
  type SellerOrder, type OrderStatus, type SellerProduct, type SellerSession, type SellerCashRow,
} from "../../services/sellerService";

type SellerView = "dashboard" | "orders" | "pickup" | "products" | "sessions" | "cash";

const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

const compactMoney = (n: number) => {
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)} rb`;
  return money(n);
};
const shortDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short" }).format(d);
};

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
const nav: { id: SellerView; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "orders", label: "Pesanan masuk", icon: "orders" },
  { id: "pickup", label: "Verifikasi pickup", icon: "checkCircle" },
  { id: "products", label: "Kelola produk", icon: "package" },
  { id: "sessions", label: "Sesi & kuota", icon: "clock" },
  { id: "cash", label: "Kas Danus", icon: "wallet" },
];

function Metric({ label, value, note, badge }: { label: string; value: string; note: string; badge?: string }) {
  return (
    <Card className="border border-border bg-surface" padding="md">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-text-muted">{label}</p>
        {badge ? (
          <span className="rounded-md bg-sage px-2 py-0.5 text-[11px] font-semibold text-sage-text">
            {badge}
          </span>
        ) : null}
      </div>
      <p className="mt-2 font-[Poppins] text-xl font-semibold text-text-primary tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-text-muted">{note}</p>
    </Card>
  );
}

type SellerDialogState =
  | { kind: "add_variant"; productId: number; productName: string }
  | { kind: "add_pickup"; productId: number; productName: string }
  | { kind: "remove_variant"; productId: number; variantId: number; variantName: string }
  | { kind: "remove_pickup"; productId: number; pickupId: number; pickupName: string }
  | { kind: "delete_session"; sessionId: number }
  | { kind: "edit_hours"; sessionId: number; start: string; end: string }
  | {
      kind: "add_quota";
      sessionId: number;
      items: { id_sesi_produk: number; nama: string; kuota_sisa: number }[];
    };

export default function SellerPage() {
  const { token, user, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const initialView: SellerView = location.pathname === "/seller/produk" ? "products" : location.pathname === "/seller/sesi" ? "sessions" : location.pathname === "/seller/kas" ? "cash" : "dashboard";
  const initials =
    user?.nama
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "S";

  const [view, setView] = useState<SellerView>(initialView);
  const organizations = useMemo(() => user?.organisasi ?? [], [user?.organisasi]);
  const [organisasiId, setOrganisasiId] = useState<number>(() => user?.organisasi?.[0]?.id_organisasi ?? 0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!organisasiId && organizations.length) setOrganisasiId(organizations[0].id_organisasi);
  }, [organisasiId, organizations]);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [orderCounts, setOrderCounts] = useState({ pending: 0, paid: 0, ready: 0 });
  const [orderDateRange, setOrderDateRange] = useState({ dari: "", sampai: "" });
  const [appliedOrderDateRange, setAppliedOrderDateRange] = useState({ dari: "", sampai: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [pickupCode, setPickupCode] = useState("");
  const [pickupMessage, setPickupMessage] = useState("");
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [productsPage, setProductsPage] = useState(1);
  const [sessions, setSessions] = useState<SellerSession[]>([]);
  const [sessionsPage, setSessionsPage] = useState(1);
  const [sessionsTotal, setSessionsTotal] = useState(0);
  const [sessionDateRange, setSessionDateRange] = useState({ dari: "", sampai: "" });
  const [appliedSessionDateRange, setAppliedSessionDateRange] = useState({ dari: "", sampai: "" });
  const [cashRows, setCashRows] = useState<SellerCashRow[]>([]);
  const [cashPage, setCashPage] = useState(1);
  const [dashboardDailyCash, setDashboardDailyCash] = useState<SellerCashRow[]>([]);
  const [dashboardSessions, setDashboardSessions] = useState<SellerSession[]>([]);
  const [productLoading, setProductLoading] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [cashLoading, setCashLoading] = useState(false);
  const [spotOptions, setSpotOptions] = useState<{ id_spot: number; nama_spot: string; patokan_lokasi?: string }[]>([]);
  const [productForm, setProductForm] = useState({ nama_produk: "", kategori: "MAKANAN_BERAT" as SellerProduct["kategori"], harga_modal: "", harga_jual: "", tipe_penjualan: "READY_STOCK" as SellerProduct["tipe_penjualan"], foto_url: "", varian: "", pickup: "" });
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoDragActive, setPhotoDragActive] = useState(false);
  const [qrisBusy, setQrisBusy] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<SellerOrder | null>(null);
  const [productMessage, setProductMessage] = useState("");
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [sessionForm, setSessionForm] = useState({ id_spot: "", tanggal_jualan: "", jam_mulai: "", jam_selesai: "" });
  const [selectedSessionProducts, setSelectedSessionProducts] = useState<number[]>([]);
  const [sessionQuotas, setSessionQuotas] = useState<Record<number, string>>({});
  const [preorderWindows, setPreorderWindows] = useState<Record<number, { buka: string; tutup: string }>>({});
  const [sessionMessage, setSessionMessage] = useState("");
  const [cashFilter, setCashFilter] = useState({ dari: "", sampai: "", group: "hari" as "hari" | "produk" | "sesi" });
  const [dashboardDateRange, setDashboardDateRange] = useState({ dari: "", sampai: "" });
  const [appliedDashboardDateRange, setAppliedDashboardDateRange] = useState({ dari: "", sampai: "" });
  const [dateFilterError, setDateFilterError] = useState("");
  const [dialog, setDialog] = useState<SellerDialogState | null>(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [hoursStart, setHoursStart] = useState("");
  const [hoursEnd, setHoursEnd] = useState("");
  const [quotaProductId, setQuotaProductId] = useState("");
  const [quotaAmount, setQuotaAmount] = useState("5");
  const [modalFormError, setModalFormError] = useState("");

  const loadOrders = useCallback(async () => {
    if (!token) return;
    if (!organisasiId) {
      setError("Akun seller belum memiliki organisasi aktif. Pastikan pengajuan seller sudah disetujui.");
      setOrders([]);
      setOrdersTotal(0);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await getSellerOrders(token, organisasiId, {
        page: view === "orders" ? ordersPage : 1,
        limit: view === "pickup" ? 50 : 20,
        status_pesanan: view === "pickup" ? "READY_TO_PICKUP" : view === "orders" && statusFilter !== "ALL" ? statusFilter : undefined,
        dari: view === "orders" || view === "pickup" ? appliedOrderDateRange.dari || undefined : undefined,
        sampai: view === "orders" || view === "pickup" ? appliedOrderDateRange.sampai || undefined : undefined,
        q: view === "orders" ? query : undefined,
      });

      setOrders(result.data);
      setOrdersTotal(result.total);
      if (result.ringkasan) setOrderCounts(result.ringkasan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengambil data pesanan.");
    } finally {
      setLoading(false);
    }
  }, [token, organisasiId, view, ordersPage, statusFilter, appliedOrderDateRange, query]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!token || !organisasiId) return;
    const isOrderView = view === "dashboard" || view === "orders" || view === "pickup";
    const isSessionView = view === "sessions";
    if (!isOrderView && !isSessionView) return;

    const intervalMs = isOrderView ? 5000 : 10000;
    const interval = window.setInterval(() => {
      if (document.hidden || dialog !== null || actionLoading !== null) return;
      if (isOrderView) {
        getSellerOrders(token, organisasiId, {
          page: view === "orders" ? ordersPage : 1,
          limit: view === "pickup" ? 50 : 20,
          status_pesanan: view === "pickup" ? "READY_TO_PICKUP" : view === "orders" && statusFilter !== "ALL" ? statusFilter : undefined,
          dari: view === "orders" || view === "pickup" ? appliedOrderDateRange.dari || undefined : undefined,
          sampai: view === "orders" || view === "pickup" ? appliedOrderDateRange.sampai || undefined : undefined,
          q: view === "orders" ? query : undefined,
        })
          .then((result) => {
            setOrders(result.data);
            setOrdersTotal(result.total);
            if (result.ringkasan) setOrderCounts(result.ringkasan);
          })
          .catch(() => {
            // Abaikan error polling latar
          });
      } else if (isSessionView) {
        getSellerSessions(token, organisasiId, sessionsPage, 20, appliedSessionDateRange)
          .then((result) => {
            setSessions(result.data);
            setSessionsTotal(result.total);
          })
          .catch(() => {
            // Abaikan error polling latar
          });
      }
    }, intervalMs);

    return () => window.clearInterval(interval);
  }, [token, organisasiId, view, dialog, actionLoading, ordersPage, statusFilter, sessionsPage, appliedOrderDateRange, appliedSessionDateRange, query]);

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
    try {
      const result = await getSellerSessions(token, organisasiId, sessionsPage, 20, appliedSessionDateRange);
      setSessions(result.data);
      setSessionsTotal(result.total);
    }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat sesi jualan."); }
    finally { setSessionLoading(false); }
  }, [token, organisasiId, sessionsPage, appliedSessionDateRange]);

  const loadCash = useCallback(async () => {
    if (!token || !organisasiId) return;
    setCashLoading(true);
    setError(null);
    try {
      const result = await getSellerCash(token, organisasiId, cashFilter);
      setCashRows(result.data);
      setCashPage(1);
    }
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

  useEffect(() => {
    if (!token || !organisasiId) return;
    let active = true;
    if (view === "dashboard") {
      Promise.all([
        getSellerCash(token, organisasiId, { ...appliedDashboardDateRange, group: "hari" }),
        getSellerSessions(token, organisasiId, 1, 20),
      ])
        .then(([cashRes, sesiRes]) => {
          if (!active) return;
          setDashboardDailyCash(cashRes.data);
          setDashboardSessions(sesiRes.data);
        })
        .catch(() => {
          // Ringkasan tambahan dashboard bersifat opsional
        });
    }
    if (view === "products" || view === "sessions") {
      getSellerProducts(token, organisasiId, 1, 50)
        .then((result) => {
          if (active) setProducts(result.data);
        })
        .catch((err: Error) => {
          if (active) setError(err.message || "Gagal memuat produk.");
        })
        .finally(() => {
          if (active) setProductLoading(false);
        });
    }
    if (view === "sessions") {
      getSellerSessions(token, organisasiId, sessionsPage, 20, appliedSessionDateRange)
        .then((result) => {
          if (active) {
            setSessions(result.data);
            setSessionsTotal(result.total);
          }
        })
        .catch((err: Error) => {
          if (active) setError(err.message || "Gagal memuat sesi jualan.");
        })
        .finally(() => {
          if (active) setSessionLoading(false);
        });
    }
    if (view === "cash") {
      getSellerCash(token, organisasiId, cashFilter)
        .then((result) => {
          if (active) {
            setCashRows(result.data);
            setCashPage(1);
            setError(null);
          }
        })
        .catch((err: Error) => {
          if (active) setError(err.message || "Gagal memuat kas Danus.");
        })
        .finally(() => {
          if (active) setCashLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [token, organisasiId, view, cashFilter, sessionsPage, appliedDashboardDateRange, appliedSessionDateRange]);

  async function uploadProductFile(file: File | undefined) {
    if (!file || !token || !organisasiId) return;
    setPhotoUploading(true);
    setProductMessage("");
    try {
      const res = await uploadSellerProductPhoto(token, organisasiId, file);
      setProductForm((f) => ({ ...f, foto_url: res.foto_url }));
      showToast("Foto produk berhasil diunggah.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload foto gagal.";
      setProductMessage(msg);
      showToast(msg, "error");
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    await uploadProductFile(file);
  }

  async function handlePhotoDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setPhotoDragActive(false);
    if (photoUploading || productLoading) return;
    await uploadProductFile(event.dataTransfer.files?.[0]);
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !organisasiId) return;
    const modal = Number(productForm.harga_modal), jual = Number(productForm.harga_jual);
    if (!productForm.nama_produk.trim() || !Number.isFinite(modal) || !Number.isFinite(jual) || modal < 0 || jual < modal) { setProductMessage("Nama produk dan harga valid wajib diisi; harga jual tidak boleh di bawah harga modal."); return; }
    setProductLoading(true); setProductMessage("");
    try {
      const payload = { nama_produk: productForm.nama_produk.trim(), kategori: productForm.kategori, harga_modal: modal, harga_jual: jual, tipe_penjualan: productForm.tipe_penjualan, foto_url: editingProductId !== null ? productForm.foto_url.trim() : (productForm.foto_url.trim() || undefined) };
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
      setProductForm({ nama_produk: "", kategori: "MAKANAN_BERAT", harga_modal: "", harga_jual: "", tipe_penjualan: "READY_STOCK", foto_url: "", varian: "", pickup: "" });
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

  const pendingCount = orderCounts.pending;

  const paidCount = orderCounts.paid;

  const readyCount = orderCounts.ready;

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
          showToast(`Pembayaran pesanan #${order.id_pesanan} dikonfirmasi.`, "success");
          break;
        case "ready":
          await markOrderReady(token, organisasiId, order.id_pesanan);
          showToast(`Pesanan #${order.id_pesanan} ditandai siap diambil.`, "success");
          break;
        case "complete":
          await completeSellerOrder(token, organisasiId, order.id_pesanan, order.kode_pengambilan);
          showToast(`Pesanan #${order.id_pesanan} selesai.`, "success");
          break;
        case "cancel":
          await cancelSellerOrder(token, organisasiId, order.id_pesanan);
          showToast(`Pesanan #${order.id_pesanan} dibatalkan.`, "info");
          break;
      }

      await loadOrders();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Aksi pesanan gagal dilakukan.";
      setError(message);
      showToast(message, "error");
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

    if (!token || !organisasiId) {
      setPickupMessage("Sesi login atau organisasi seller tidak ditemukan.");
      return;
    }

    let candidates: SellerOrder[];
    try {
      const result = await getSellerOrders(token, organisasiId, { kode: code, limit: 10 });
      candidates = result.data;
    } catch (err) {
      setPickupMessage(err instanceof Error ? err.message : "Gagal memeriksa kode pickup.");
      return;
    }

    const order =
      candidates.find((item) => item.status_pesanan === "READY_TO_PICKUP") ?? candidates[0];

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

  const activeOrg = organizations.find((o) => o.id_organisasi === organisasiId);

  const handleQrisUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !token || !organisasiId) return;
    setQrisBusy(true);
    try {
      await uploadSellerQris(token, organisasiId, file);
      await refreshUser();
      showToast("QRIS organisasi berhasil disimpan.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mengunggah QRIS.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setQrisBusy(false);
    }
  };

  const handleQrisRemove = async () => {
    if (!token || !organisasiId) return;
    setQrisBusy(true);
    try {
      await removeSellerQris(token, organisasiId);
      await refreshUser();
      showToast("QRIS dihapus. Pembeli sementara hanya bisa memakai Cash / COD.", "info");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menghapus QRIS.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setQrisBusy(false);
    }
  };
  const weeklyCash = useMemo(() => {
    const sorted = [...dashboardDailyCash]
      .filter((r) => r.tanggal)
      .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
    return appliedDashboardDateRange.dari || appliedDashboardDateRange.sampai ? sorted : sorted.slice(-7);
  }, [dashboardDailyCash, appliedDashboardDateRange]);
  const maxWeeklyOmzet = useMemo(
    () => Math.max(...weeklyCash.map((w) => w.omzet), 1),
    [weeklyCash],
  );
  const weeklyTotal = useMemo(() => weeklyCash.reduce((sum, w) => sum + w.omzet, 0), [weeklyCash]);
  const weeklyPeak = useMemo(
    () => weeklyCash.reduce<SellerCashRow | null>((best, row) => (!best || row.omzet > best.omzet ? row : best), null),
    [weeklyCash],
  );
  const totalCashPeriod = useMemo(() => dashboardDailyCash.reduce((sum, r) => sum + r.omzet, 0), [dashboardDailyCash]);
  const totalProfitPeriod = useMemo(() => dashboardDailyCash.reduce((sum, r) => sum + r.laba, 0), [dashboardDailyCash]);
  const readyOrders = useMemo(
    () => orders.filter((order) => order.status_pesanan === "READY_TO_PICKUP"),
    [orders],
  );
  const activeSessions = useMemo(
    () => dashboardSessions.filter((s) => s.status_sesi === "OPEN" || s.status_sesi === "UPCOMING").slice(0, 4),
    [dashboardSessions],
  );

  const pageTitle: Record<SellerView, [string, string, string]> = {
    dashboard: ["Seller / Ringkasan", "Ringkasan penjualan", "Pantau antrean pesanan, tren omzet, dan jadwal stand organisasi."],
    orders: ["Seller / Pesanan", "Pesanan masuk", "Kelola konfirmasi pembayaran, penyiapan, dan penyelesaian pesanan."],
    pickup: ["Seller / Pickup", "Verifikasi pickup", "Validasi kode pengambilan dari pembeli di stand."],
    products: ["Seller / Produk", "Manajemen produk", "Kelola katalog produk, foto, varian, dan metode pickup."],
    sessions: ["Seller / Sesi", "Manajemen sesi jualan", "Atur spot, jadwal operasional, kuota produk, dan referensi kuota."],
    cash: ["Seller / Kas", "Kas Danus", "Rekap omzet, modal, dan laba bersih dari pesanan COMPLETED."],
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-background text-text-primary">
      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Tutup menu seller"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-[var(--z-nav)] bg-brand/40 md:hidden"
        />
      ) : null}

      <aside
        aria-label="Navigasi seller"
        className={`fixed inset-y-0 left-0 z-[var(--z-drawer)] flex h-screen shrink-0 flex-col border-r border-border bg-surface transition-all duration-200 md:sticky md:top-0 md:z-auto md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } ${sidebarCollapsed ? "w-[240px] md:w-[76px]" : "w-[240px]"}`}
      >
        <div className={`flex items-center justify-between border-b border-border py-5 ${sidebarCollapsed ? "px-4 md:justify-center md:px-2" : "px-5"}`}>
          <div className={`flex items-center gap-2.5 ${sidebarCollapsed ? "md:hidden" : ""}`}>
            <img src="/logo-icon.png" alt="" className="h-9 w-9 shrink-0 object-contain" />
            <div className="min-w-0">
              <h1 className="font-[Poppins] text-xl font-semibold leading-6 text-brand">DanusGo</h1>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">Seller Center</p>
            </div>
          </div>
          {sidebarCollapsed ? (
            <img
              src="/logo-icon.png"
              alt="DanusGo"
              className="hidden h-9 w-9 object-contain md:block"
            />
          ) : null}
          <button
            type="button"
            aria-label={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            title={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:bg-surface-low hover:text-brand md:inline-flex"
          >
            <Icon name={sidebarCollapsed ? "arrowRight" : "arrowLeft"} size={15} />
          </button>
        </div>

        <div className={`mx-4 mt-4 rounded-[16px] bg-brand p-4 text-white ${sidebarCollapsed ? "md:hidden" : ""}`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-container">Panitia Danus</p>
          <p className="mt-1 line-clamp-1 font-semibold">{activeOrg?.nama_organisasi ?? "Portal Seller"}</p>
          <p className="mt-1 line-clamp-1 text-xs text-white/75">{user?.nama ?? "Pengelola stand"}</p>
        </div>

        <nav aria-label="Menu operasional seller" className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
          <p className={`mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-text-muted ${sidebarCollapsed ? "md:hidden" : ""}`}>
            Operasional stand
          </p>
          {nav.map((item) => (
            <button
              type="button"
              key={item.id}
              title={item.label}
              onClick={() => {
                if (item.id === "products" && !products.length) setProductLoading(true);
                if (item.id === "sessions" && !sessions.length) setSessionLoading(true);
                if (item.id === "cash" && !cashRows.length) setCashLoading(true);
                setView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand ${
                sidebarCollapsed ? "md:justify-center md:px-0" : ""
              } ${
                view === item.id ? "bg-brand-container text-brand" : "text-text-secondary hover:bg-surface-low hover:text-brand"
              }`}
            >
              <Icon name={item.icon} size={18} />
              <span className={sidebarCollapsed ? "md:hidden" : ""}>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="space-y-1 border-t border-border p-3">
          <button
            type="button"
            title="Mode Buyer"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate("/");
            }}
            className={`flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand ${
              sidebarCollapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <Icon name="switch" size={16} />
            <span className={sidebarCollapsed ? "md:hidden" : ""}>Mode Buyer</span>
          </button>
          <button
            type="button"
            title="Profil Akun"
            onClick={() => {
              setMobileMenuOpen(false);
              navigate("/profil");
            }}
            className={`flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand ${
              sidebarCollapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <Icon name="user" size={16} />
            <span className={sidebarCollapsed ? "md:hidden" : ""}>Profil Akun</span>
          </button>
          <button
            type="button"
            title="Keluar"
            onClick={handleLogout}
            className={`flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-xs font-semibold text-terracotta-text transition-colors hover:bg-terracotta-container focus-visible:outline-2 focus-visible:outline-brand ${
              sidebarCollapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <Icon name="arrowLeft" size={16} />
            <span className={sidebarCollapsed ? "md:hidden" : ""}>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-[var(--z-sticky)] flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 md:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Buka menu seller"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-[12px] text-text-secondary transition hover:bg-surface-low md:hidden"
            >
              <Icon name="menu" size={20} />
            </button>
            <div>
              <p className="text-sm font-semibold text-brand">Portal Panitia Seller</p>
              <p className="hidden text-xs text-text-muted sm:block">{activeOrg?.nama_organisasi ?? "DanusGo Seller Center"}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:gap-3">
            {pendingCount + paidCount > 0 ? (
              <button
                type="button"
                onClick={() => setView("orders")}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-mustard/30 bg-mustard-container px-2.5 text-xs font-semibold text-mustard-text transition hover:opacity-90"
              >
                <Icon name="orders" size={14} />
                <span>{pendingCount + paidCount} antrean</span>
              </button>
            ) : null}
            {organizations.length > 0 && (
              <label className="text-xs">
                <span className="sr-only">Organisasi aktif</span>
                <select
                  value={organisasiId}
                  onChange={(event) => {
                    setOrganisasiId(Number(event.target.value));
                    setOrdersPage(1);
                    setProductsPage(1);
                    setSessionsPage(1);
                    setCashPage(1);
                  }}
                  className="h-9 max-w-[165px] rounded-[10px] border border-border bg-surface px-3 text-xs font-semibold text-brand sm:max-w-[210px]"
                >
                  {organizations.map((org) => (
                    <option key={org.id_organisasi} value={org.id_organisasi}>
                      {org.nama_organisasi}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              onClick={() => navigate("/")}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border px-2.5 text-xs font-semibold text-brand hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-brand md:hidden"
            >
              <Icon name="switch" size={13} />
              <span>Buyer</span>
            </button>
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-text-primary">{user?.nama ?? "Seller"}</p>
              <p className="text-[11px] text-text-muted">{user?.role ?? "SELLER"}</p>
            </div>
            <div
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-brand-container text-xs font-bold text-brand sm:flex"
              aria-label={`Pengguna ${user?.nama ?? "Seller"}`}
            >
              {initials}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden h-9 rounded-[10px] border border-border px-3 text-xs font-semibold text-text-secondary transition hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand md:inline-flex md:items-center"
            >
              Keluar
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 pb-24 md:p-6 md:pb-8 xl:p-8">
          <section className="space-y-5 text-text-primary">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-text-muted">{pageTitle[view][0]}</p>
                <h1 className="mt-1 font-[Poppins] text-2xl font-semibold tracking-tight text-brand">{pageTitle[view][1]}</h1>
                <p className="mt-1 text-sm text-text-muted">{pageTitle[view][2]}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">Stand aktif</Badge>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Muat ulang data seller"
                  title="Muat ulang"
                  className="w-9 px-0"
                  onClick={() => {
                    if (view === "products") void loadProducts();
                    else if (view === "sessions") void loadSessions();
                    else if (view === "cash") void loadCash();
                    else void loadOrders();
                  }}
                  disabled={loading || productLoading || sessionLoading || cashLoading}
                >
                  <Icon
                    name="refresh"
                    size={15}
                    className={loading || productLoading || sessionLoading || cashLoading ? "animate-spin" : ""}
                  />
                </Button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
                {error}
              </div>
            )}
            {dateFilterError && (
              <div role="alert" className="rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
                {dateFilterError}
              </div>
            )}

            {view === "dashboard" && (
              <>
                <Card className="border border-border bg-surface" padding="md">
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="text-xs font-semibold text-text-secondary">
                      Omzet dari
                      <input type="date" value={dashboardDateRange.dari} onChange={(e) => setDashboardDateRange((range) => ({ ...range, dari: e.target.value }))} className="mt-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
                    </label>
                    <label className="text-xs font-semibold text-text-secondary">
                      Sampai
                      <input type="date" value={dashboardDateRange.sampai} onChange={(e) => setDashboardDateRange((range) => ({ ...range, sampai: e.target.value }))} className="mt-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
                    </label>
                    <Button size="sm" onClick={() => {
                      if (dashboardDateRange.dari && dashboardDateRange.sampai && dashboardDateRange.dari > dashboardDateRange.sampai) {
                        setDateFilterError("Tanggal dari tidak boleh melewati tanggal sampai.");
                        return;
                      }
                      setDateFilterError("");
                      setAppliedDashboardDateRange({ ...dashboardDateRange });
                    }} disabled={cashLoading}>Terapkan tanggal</Button>
                    <Button size="sm" variant="outline" onClick={() => {
                      setDashboardDateRange({ dari: "", sampai: "" });
                      setAppliedDashboardDateRange({ dari: "", sampai: "" });
                      setDateFilterError("");
                    }} disabled={cashLoading || (!dashboardDateRange.dari && !dashboardDateRange.sampai)}>Reset</Button>
                    <p className="text-xs text-text-muted">Kosongkan tanggal untuk memakai 30 hari terakhir.</p>
                  </div>
                </Card>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Metric label="Menunggu pembayaran" value={String(pendingCount)} note="Pesanan berstatus PENDING" badge={pendingCount > 0 ? "Perlu cek" : undefined} />
                  <Metric label="Sudah dibayar" value={String(paidCount)} note="Menunggu disiapkan" />
                  <Metric label="Siap diambil" value={String(readyCount)} note="Menunggu pickup pembeli" />
                  <Metric
                    label={appliedDashboardDateRange.dari || appliedDashboardDateRange.sampai ? "Omzet pada periode" : "Omzet 30 hari"}
                    value={compactMoney(totalCashPeriod)}
                    note={`Laba bersih ${compactMoney(totalProfitPeriod)}`}
                    badge="Kas"
                  />
                </div>

                <div className="grid items-stretch gap-4 lg:grid-cols-12">
                  <Card className="flex flex-col border border-border bg-surface lg:col-span-8" padding="md">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-[Poppins] text-sm font-semibold">{appliedDashboardDateRange.dari || appliedDashboardDateRange.sampai ? "Tren omzet pada rentang pilihan" : "Tren omzet 7 hari terakhir"}</h2>
                        <p className="mt-0.5 text-xs text-text-muted">Ringkasan penjualan selesai (COMPLETED)</p>
                      </div>
                      <Button variant="secondary" size="xs" onClick={() => setView("cash")}>
                        <span>Detail Kas</span>
                        <Icon name="arrowRight" size={13} />
                      </Button>
                    </div>

                    {weeklyCash.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center py-14 text-sm text-text-muted">
                        {appliedDashboardDateRange.dari || appliedDashboardDateRange.sampai
                          ? "Belum ada transaksi COMPLETED pada rentang ini."
                          : "Belum ada transaksi COMPLETED dalam 7 hari terakhir."}
                      </div>
                    ) : (
                      <>
                        <div className="mt-5 h-44 flex-1 overflow-x-auto border-b border-border">
                          <div className="flex h-full items-end gap-2.5 px-1 pb-2" style={{ minWidth: `${Math.max(320, weeklyCash.length * 48)}px` }}>
                            {weeklyCash.map((item, i) => {
                              const pct = Math.max(12, Math.round((item.omzet / maxWeeklyOmzet) * 100));
                              const isLatest = i === weeklyCash.length - 1;
                              return (
                                <div
                                  key={item.tanggal ?? i}
                                  className="group flex h-full min-w-[38px] flex-1 flex-col items-center justify-end gap-1.5"
                                  title={`${item.tanggal}: ${money(item.omzet)}`}
                                >
                                  <span className="text-[11px] font-medium text-text-muted tabular-nums">
                                    {compactMoney(item.omzet)}
                                  </span>
                                  <div
                                    className={`w-full max-w-[46px] rounded-t-[8px] transition-colors ${
                                      isLatest ? "bg-brand" : "bg-brand-container group-hover:bg-brand/60"
                                    }`}
                                    style={{ height: `${pct}%` }}
                                  />
                                  <span className="text-[11px] font-medium text-text-secondary">
                                    {item.tanggal ? shortDate(item.tanggal) : "—"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
                          <div>
                            <p className="text-text-muted">{appliedDashboardDateRange.dari || appliedDashboardDateRange.sampai ? "Total rentang" : "Total 7 hari"}</p>
                            <p className="mt-0.5 font-semibold text-text-primary tabular-nums">{compactMoney(weeklyTotal)}</p>
                          </div>
                          <div>
                            <p className="text-text-muted">Rata-rata / hari</p>
                            <p className="mt-0.5 font-semibold text-text-primary tabular-nums">
                              {compactMoney(weeklyTotal / Math.max(1, weeklyCash.length))}
                            </p>
                          </div>
                          <div>
                            <p className="text-text-muted">Puncak harian</p>
                            <p className="mt-0.5 font-semibold text-brand tabular-nums">
                              {weeklyPeak?.tanggal ? `${shortDate(weeklyPeak.tanggal)} (${compactMoney(weeklyPeak.omzet)})` : "—"}
                            </p>
                          </div>
                        </div>
                      </>
                    )}
                  </Card>

                  <div className="flex flex-col gap-4 lg:col-span-4">
                    <Card className="border border-border bg-surface" padding="md">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-[Poppins] text-sm font-semibold text-text-primary">Perlu tindakan</h2>
                        <Badge variant={pendingCount + paidCount > 0 ? "warning" : "success"}>
                          {pendingCount + paidCount > 0 ? `${pendingCount + paidCount} antrean` : "Terkendali"}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-text-muted">
                        {pendingCount + paidCount > 0
                          ? `${pendingCount} menunggu bayar dan ${paidCount} perlu disiapkan untuk pickup.`
                          : "Belum ada pesanan baru yang menunggu tindakan."}
                      </p>
                      <Button variant="secondary" size="xs" className="mt-3 w-full" onClick={() => setView("orders")}>
                        <span>Kelola pesanan</span>
                        <Icon name="arrowRight" size={13} />
                      </Button>
                    </Card>

                    <Card className="flex-1 border border-border bg-surface" padding="md">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-[Poppins] text-sm font-semibold">Sesi jualan aktif</h2>
                        <Button variant="secondary" size="xs" onClick={() => setView("sessions")}>
                          <span>Kelola sesi</span>
                          <Icon name="arrowRight" size={13} />
                        </Button>
                      </div>
                      <p className="mt-0.5 text-xs text-text-muted">Jadwal OPEN &amp; UPCOMING terdekat</p>

                      {activeSessions.length === 0 ? (
                        <p className="mt-5 text-xs text-text-muted">Belum ada sesi jualan aktif atau terjadwal.</p>
                      ) : (
                        <div className="mt-3 divide-y divide-border">
                          {activeSessions.map((sesi) => (
                            <div key={sesi.id_sesi} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-text-primary">
                                  {sesi.nama_spot ?? `Spot #${sesi.id_spot}`}
                                </p>
                                <p className="text-text-muted">
                                  {sesi.tanggal_jualan} · {sesi.jam_mulai.slice(0, 5)}–{sesi.jam_selesai.slice(0, 5)}
                                </p>
                              </div>
                              <Badge variant={sesi.status_sesi === "OPEN" ? "success" : "warning"}>
                                {sesi.status_sesi}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>
                </div>

                <Card className="border border-border bg-surface" padding="none">
                  <div className="flex items-center justify-between border-b border-border px-5 py-4">
                    <div>
                      <h2 className="font-[Poppins] text-sm font-semibold">Pesanan terbaru</h2>
                      <p className="mt-0.5 text-xs text-text-muted">5 pesanan terakhir organisasi</p>
                    </div>

                    <Button variant="secondary" size="xs" onClick={() => setView("orders")}>
                      <span>Lihat semua</span>
                      <Icon name="arrowRight" size={13} />
                    </Button>
                  </div>

                  <OrderTable orders={orders.slice(0, 5)} loading={loading} onAction={handleOrderAction} onSelect={setSelectedOrder} embedded />
                </Card>
              </>
            )}

            {view === "orders" && (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Metric label="Pesanan baru" value={String(pendingCount)} note="Perlu konfirmasi bayar" />
                  <Metric label="Sudah dibayar" value={String(paidCount)} note="Perlu disiapkan" />
                  <Metric label="Siap diambil" value={String(readyCount)} note="Menunggu pembeli" />
                </div>

                <Card className="border border-border bg-surface" padding="none">
                  <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
                    <input
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setOrdersPage(1);
                      }}
                      placeholder="Cari ID pesanan, nama, atau NIM…"
                      className="h-9 min-w-[200px] flex-1 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
                    />

                    <select
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(e.target.value as OrderStatus | "ALL");
                        setOrdersPage(1);
                      }}
                      className="h-9 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
                    >
                      <option value="ALL">Semua status</option>
                      <option value="PENDING">Menunggu pembayaran</option>
                      <option value="PAID">Sudah dibayar</option>
                      <option value="READY_TO_PICKUP">Siap diambil</option>
                      <option value="COMPLETED">Selesai</option>
                      <option value="CANCELLED">Dibatalkan</option>
                    </select>

                    <label className="text-[11px] font-semibold text-text-secondary">
                      Dari<input type="date" value={orderDateRange.dari} onChange={(e) => setOrderDateRange((range) => ({ ...range, dari: e.target.value }))} className="ml-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
                    </label>
                    <label className="text-[11px] font-semibold text-text-secondary">
                      Sampai<input type="date" value={orderDateRange.sampai} onChange={(e) => setOrderDateRange((range) => ({ ...range, sampai: e.target.value }))} className="ml-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
                    </label>
                    <Button size="sm" onClick={() => {
                      if (orderDateRange.dari && orderDateRange.sampai && orderDateRange.dari > orderDateRange.sampai) {
                        setDateFilterError("Tanggal dari tidak boleh melewati tanggal sampai.");
                        return;
                      }
                      setDateFilterError("");
                      setOrdersPage(1);
                      setAppliedOrderDateRange({ ...orderDateRange });
                    }}>Terapkan tanggal</Button>
                    <Button size="sm" variant="outline" disabled={!orderDateRange.dari && !orderDateRange.sampai} onClick={() => {
                      setDateFilterError("");
                      setOrdersPage(1);
                      setOrderDateRange({ dari: "", sampai: "" });
                      setAppliedOrderDateRange({ dari: "", sampai: "" });
                    }}>Reset</Button>

                    <ExportButtons
                      size="sm"
                      disabled={loading || orders.length === 0}
                      onExportCsv={() => {
                        const headers = ["ID Pesanan", "Waktu Pesan", "Pembeli", "NIM", "ID Sesi", "Tanggal Jualan", "Jam Mulai", "Jam Selesai", "Metode Bayar", "Jumlah Item", "Total Bayar", "Status", "Kode Pengambilan"];
                        const rows = orders.map((o) => [o.id_pesanan, o.waktu_pesan, o.nama_buyer, o.nim, o.id_sesi, o.tanggal_jualan, o.jam_mulai, o.jam_selesai, o.metode_bayar, o.jumlah_item, o.total_bayar, o.status_pesanan, o.kode_pengambilan]);
                        exportToCsv(`pesanan-seller-org-${organisasiId}`, headers, rows);
                      }}
                      onExportXlsx={() => {
                        const headers = ["ID Pesanan", "Waktu Pesan", "Pembeli", "NIM", "ID Sesi", "Tanggal Jualan", "Jam Mulai", "Jam Selesai", "Metode Bayar", "Jumlah Item", "Total Bayar", "Status", "Kode Pengambilan"];
                        const rows = orders.map((o) => [o.id_pesanan, o.waktu_pesan, o.nama_buyer, o.nim, o.id_sesi, o.tanggal_jualan, o.jam_mulai, o.jam_selesai, o.metode_bayar, o.jumlah_item, o.total_bayar, o.status_pesanan, o.kode_pengambilan]);
                        exportToXlsx(`pesanan-seller-org-${organisasiId}`, [{ name: "Pesanan Masuk", headers, rows }]);
                      }}
                    />
                  </div>

                  <OrderTable orders={orders} loading={loading} onAction={handleOrderAction} onSelect={setSelectedOrder} page={ordersPage} total={ordersTotal} onPageChange={setOrdersPage} embedded />
                </Card>
              </>
            )}

            {view === "pickup" && (
              <div className="grid items-start gap-4 lg:grid-cols-12">
                <Card className="border border-border bg-surface lg:col-span-12" padding="md">
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="text-xs font-semibold text-text-secondary">
                      Pesanan dari
                      <input type="date" value={orderDateRange.dari} onChange={(e) => setOrderDateRange((range) => ({ ...range, dari: e.target.value }))} className="mt-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
                    </label>
                    <label className="text-xs font-semibold text-text-secondary">
                      Sampai
                      <input type="date" value={orderDateRange.sampai} onChange={(e) => setOrderDateRange((range) => ({ ...range, sampai: e.target.value }))} className="mt-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
                    </label>
                    <Button size="sm" onClick={() => {
                      if (orderDateRange.dari && orderDateRange.sampai && orderDateRange.dari > orderDateRange.sampai) {
                        setDateFilterError("Tanggal dari tidak boleh melewati tanggal sampai.");
                        return;
                      }
                      setDateFilterError("");
                      setAppliedOrderDateRange({ ...orderDateRange });
                    }}>Terapkan tanggal</Button>
                    <Button size="sm" variant="outline" disabled={!orderDateRange.dari && !orderDateRange.sampai} onClick={() => {
                      setDateFilterError("");
                      setOrderDateRange({ dari: "", sampai: "" });
                      setAppliedOrderDateRange({ dari: "", sampai: "" });
                    }}>Reset</Button>
                  </div>
                </Card>
                <Card className="border border-border bg-surface lg:col-span-5" padding="md">
                  <h2 className="font-[Poppins] text-base font-semibold">Verifikasi kode pickup</h2>
                  <p className="mt-1 text-xs text-text-muted">Masukkan 6 karakter kode pengambilan yang ditunjukkan pembeli.</p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <input
                      value={pickupCode}
                      onChange={(e) => setPickupCode(e.target.value)}
                      placeholder="Contoh: A1B2C3"
                      className="h-9 flex-1 rounded-[10px] border border-border bg-surface px-3 font-mono text-sm uppercase outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
                    />
                    <Button size="sm" onClick={() => void handlePickupVerification()} disabled={actionLoading !== null}>
                      Verifikasi
                    </Button>
                  </div>

                  {pickupMessage && <p className="mt-3 rounded-[10px] bg-surface-low p-3 text-xs font-medium text-text-primary">{pickupMessage}</p>}
                </Card>

                <Card className="border border-border bg-surface lg:col-span-7" padding="none">
                  <div className="flex items-center justify-between border-b border-border px-5 py-4">
                    <div>
                      <h2 className="font-[Poppins] text-sm font-semibold">Pesanan siap diambil</h2>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {ordersTotal} pesanan berstatus READY_TO_PICKUP
                        {ordersTotal > readyOrders.length ? ` · menampilkan ${readyOrders.length} terbaru` : ""}
                      </p>
                    </div>
                    <Badge variant={ordersTotal > 0 ? "success" : "neutral"}>{ordersTotal}</Badge>
                  </div>

                  <div className="divide-y divide-border">
                    {readyOrders.length === 0 ? (
                      <p className="px-5 py-8 text-center text-sm text-text-muted">Belum ada pesanan siap diambil.</p>
                    ) : (
                      readyOrders.map((order) => (
                        <div key={order.id_pesanan} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                          <div>
                            <p className="text-sm font-semibold">Pesanan #{order.id_pesanan} · {order.nama_buyer}</p>
                            <p className="text-xs text-text-muted">NIM {order.nim} · {money(order.total_bayar)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="success">READY_TO_PICKUP</Badge>
                            <Button
                              size="xs"
                              variant="secondary"
                              disabled={actionLoading === order.id_pesanan}
                              onClick={() => void handleOrderAction(order, "complete")}
                            >
                              Selesaikan
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              </div>
            )}

            {view === "products" && (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                <Card className="border border-border bg-surface" padding="none">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
                    <div>
                      <h2 className="font-[Poppins] text-sm font-semibold">Produk organisasi</h2>
                      <p className="mt-0.5 text-xs text-text-muted">{products.length} produk terdaftar</p>
                    </div>
                    <ExportButtons
                      disabled={productLoading || products.length === 0}
                      onExportCsv={() => {
                        const headers = ["ID Produk", "Nama Produk", "Kategori", "Harga Modal", "Harga Jual", "Tipe Penjualan", "Varian", "Metode Pickup"];
                        const rows = products.map((p) => [p.id_produk, p.nama_produk, p.kategori, p.harga_modal, p.harga_jual, p.tipe_penjualan, (p.varian ?? []).map((v) => v.nama_varian).join("; "), (p.pickup ?? []).map((m) => m.metode_pickup).join("; ")]);
                        exportToCsv(`produk-org-${organisasiId}`, headers, rows);
                      }}
                      onExportXlsx={() => {
                        const headers = ["ID Produk", "Nama Produk", "Kategori", "Harga Modal", "Harga Jual", "Tipe Penjualan", "Varian", "Metode Pickup"];
                        const rows = products.map((p) => [p.id_produk, p.nama_produk, p.kategori, p.harga_modal, p.harga_jual, p.tipe_penjualan, (p.varian ?? []).map((v) => v.nama_varian).join("; "), (p.pickup ?? []).map((m) => m.metode_pickup).join("; ")]);
                        exportToXlsx(`produk-org-${organisasiId}`, [{ name: "Produk", headers, rows }]);
                      }}
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-[650px] w-full text-left text-sm">
                      <thead className="bg-surface-low text-xs text-text-muted">
                        <tr>
                          {["Produk", "Kategori", "Harga modal", "Harga jual", "Tipe", "Varian / pickup", "Aksi"].map((h) => (
                            <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {productLoading && <SkeletonTableRows cols={7} rows={5} />}
                        {!productLoading && !products.length && <tr><td colSpan={7} className="p-6 text-center text-text-muted">Belum ada produk organisasi.</td></tr>}
                        {!productLoading && products.slice((productsPage - 1) * 20, productsPage * 20).map((p) => (
                          <tr key={p.id_produk} className="border-t border-border">
                            <td className="px-4 py-3 font-semibold">
                              <div className="flex items-center gap-2.5">
                                <ProductThumb src={p.foto_url} alt={p.nama_produk} size="sm" showPlaceholder />
                                <span>{p.nama_produk}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-text-secondary">{p.kategori}</td>
                            <td className="px-4 py-3 tabular-nums text-text-secondary">{money(p.harga_modal)}</td>
                            <td className="px-4 py-3 font-medium tabular-nums">{money(p.harga_jual)}</td>
                            <td className="px-4 py-3 text-xs">{p.tipe_penjualan}</td>
                            <td className="px-4 py-3 text-xs">
                              <div className="flex flex-wrap gap-1.5">
                                {p.varian?.map((v) => (
                                  <span key={v.id_varian} className="inline-flex items-center gap-1 rounded-lg bg-surface-low py-0.5 pl-2 pr-0.5">
                                    {v.nama_varian}
                                    <button type="button" aria-label={`Hapus varian ${v.nama_varian}`} onClick={() => setDialog({ kind: "remove_variant", productId: p.id_produk, variantId: v.id_varian, variantName: v.nama_varian })} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-secondary hover:bg-terracotta-container hover:text-terracotta-text">
                                      <Icon name="close" size={11} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {p.pickup?.map((v) => (
                                  <span key={v.id_pickup} className="inline-flex items-center gap-1 rounded-lg bg-surface-low py-0.5 pl-2 pr-0.5">
                                    {v.metode_pickup}
                                    <button type="button" aria-label={`Hapus metode pickup ${v.metode_pickup}`} onClick={() => setDialog({ kind: "remove_pickup", productId: p.id_produk, pickupId: v.id_pickup, pickupName: v.metode_pickup })} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-secondary hover:bg-terracotta-container hover:text-terracotta-text">
                                      <Icon name="close" size={11} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                              <div className="mt-2 flex gap-1.5">
                                <Button size="xs" variant="secondary" onClick={() => setDialog({ kind: "add_variant", productId: p.id_produk, productName: p.nama_produk })}>+ Varian</Button>
                                <Button size="xs" variant="secondary" onClick={() => setDialog({ kind: "add_pickup", productId: p.id_produk, productName: p.nama_produk })}>+ Pickup</Button>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <Button size="xs" variant="secondary" onClick={() => { setEditingProductId(p.id_produk); setProductForm({ nama_produk: p.nama_produk, kategori: p.kategori, harga_modal: String(p.harga_modal), harga_jual: String(p.harga_jual), tipe_penjualan: p.tipe_penjualan, foto_url: p.foto_url ?? "", varian: "", pickup: "" }); setProductMessage("Mode edit produk aktif."); }}>
                                Edit
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar page={productsPage} total={products.length} pageSize={20} onPageChange={setProductsPage} disabled={productLoading} />
                </Card>

                <Card className="h-fit border border-border bg-surface" padding="md">
                  <h2 className="font-[Poppins] text-sm font-semibold">{editingProductId !== null ? "Edit produk" : "Tambah produk"}</h2>
                  <p className="mt-0.5 text-xs text-text-muted">Lengkapi informasi produk dan foto opsional.</p>
                  <form onSubmit={submitProduct} className="mt-4 space-y-3">
                    <label className="block text-xs font-semibold">Nama produk<input required value={productForm.nama_produk} onChange={(e) => setProductForm((f) => ({ ...f, nama_produk: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    <label className="block text-xs font-semibold">Kategori<select value={productForm.kategori} onChange={(e) => setProductForm((f) => ({ ...f, kategori: e.target.value as SellerProduct["kategori"] }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"><option value="MAKANAN_BERAT">Makanan berat</option><option value="SNACK">Snack</option><option value="MINUMAN">Minuman</option><option value="MERCHANDISE">Merchandise</option></select></label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="text-xs font-semibold">Harga modal<input required type="number" min="0" value={productForm.harga_modal} onChange={(e) => setProductForm((f) => ({ ...f, harga_modal: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                      <label className="text-xs font-semibold">Harga jual<input required type="number" min="0" value={productForm.harga_jual} onChange={(e) => setProductForm((f) => ({ ...f, harga_jual: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    </div>
                    <label className="block text-xs font-semibold">Tipe penjualan<select value={productForm.tipe_penjualan} onChange={(e) => setProductForm((f) => ({ ...f, tipe_penjualan: e.target.value as SellerProduct["tipe_penjualan"] }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"><option value="READY_STOCK">Ready stock</option><option value="PRE_ORDER">Pre-order</option></select></label>
                    <div className="block text-xs font-semibold">
                      <span>Foto produk (opsional, maks. 5 MB)</span>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setPhotoDragActive(true);
                        }}
                        onDragLeave={() => setPhotoDragActive(false)}
                        onDrop={(e) => void handlePhotoDrop(e)}
                        className={`mt-1.5 flex items-center gap-3 rounded-[12px] border border-dashed p-2.5 transition-colors ${
                          photoDragActive ? "border-brand bg-brand-container/40" : "border-border"
                        }`}
                      >
                        <ProductThumb src={productForm.foto_url} alt="Preview foto produk" size="lg" showPlaceholder expandable />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => void handlePhotoUpload(e)} disabled={photoUploading || productLoading} className="block w-full text-xs font-normal text-text-secondary file:mr-2 file:rounded-lg file:border-0 file:bg-brand-container file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-brand hover:file:bg-brand-container/80" />
                          <p className="text-[11px] font-normal text-text-muted">Tarik &amp; lepas gambar di sini atau pilih file.</p>
                          {photoUploading && <p className="text-[11px] font-medium text-brand">Mengunggah foto…</p>}
                          {productForm.foto_url && !photoUploading && <Button type="button" size="xs" variant="outline" onClick={() => setProductForm((f) => ({ ...f, foto_url: "" }))}>Hapus foto</Button>}
                        </div>
                      </div>
                    </div>
                    <label className="block text-xs font-semibold">Varian (pisahkan koma)<input value={productForm.varian} onChange={(e) => setProductForm((f) => ({ ...f, varian: e.target.value }))} placeholder="Original, Pedas" className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    <label className="block text-xs font-semibold">Metode pickup (pisahkan koma)<input value={productForm.pickup} onChange={(e) => setProductForm((f) => ({ ...f, pickup: e.target.value }))} placeholder="Ambil di stand, Titip" className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    {productMessage && <p role="status" className="rounded-xl bg-surface-low px-3 py-2 text-xs font-medium">{productMessage}</p>}
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" fullWidth disabled={productLoading || photoUploading}>{productLoading ? "Menyimpan…" : editingProductId !== null ? "Simpan perubahan" : "Tambah produk"}</Button>
                      {editingProductId !== null && <Button type="button" size="sm" variant="outline" onClick={() => { setEditingProductId(null); setProductForm({ nama_produk: "", kategori: "MAKANAN_BERAT", harga_modal: "", harga_jual: "", tipe_penjualan: "READY_STOCK", foto_url: "", varian: "", pickup: "" }); }}>Batal</Button>}
                    </div>
                  </form>
                </Card>
              </div>
            )}

            {view === "sessions" && (
              <div className="space-y-5">
                <Card className="border border-border bg-surface" padding="md">
                  <h2 className="font-[Poppins] text-sm font-semibold">Buat sesi jualan</h2>
                  <p className="mt-0.5 text-xs text-text-muted">Tentukan spot, tanggal, jam operasional, dan kuota produk awal.</p>
                  <form onSubmit={submitSession} className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <label className="text-xs font-semibold">Spot<select required value={sessionForm.id_spot} onChange={(e) => setSessionForm((f) => ({ ...f, id_spot: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"><option value="">Pilih spot</option>{spotOptions.map((spot) => <option key={spot.id_spot} value={spot.id_spot}>#{spot.id_spot} — {spot.nama_spot}</option>)}</select></label>
                    <label className="text-xs font-semibold">Tanggal jualan<input required type="date" value={sessionForm.tanggal_jualan} onChange={(e) => setSessionForm((f) => ({ ...f, tanggal_jualan: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    <label className="text-xs font-semibold">Jam mulai<input required type="time" value={sessionForm.jam_mulai} onChange={(e) => setSessionForm((f) => ({ ...f, jam_mulai: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    <label className="text-xs font-semibold">Jam selesai<input required type="time" value={sessionForm.jam_selesai} onChange={(e) => setSessionForm((f) => ({ ...f, jam_selesai: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    <div className="md:col-span-2 xl:col-span-4">
                      <p className="text-xs font-semibold">Produk dan kuota awal</p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {products.map((p) => (
                          <div key={p.id_produk} className="rounded-[12px] border border-border p-3 text-xs">
                            <label className="flex items-center gap-2.5">
                              <input type="checkbox" checked={selectedSessionProducts.includes(p.id_produk)} onChange={(e) => setSelectedSessionProducts((ids) => e.target.checked ? [...ids, p.id_produk] : ids.filter((id) => id !== p.id_produk))} />
                              <span className="min-w-0 flex-1 font-medium">{p.nama_produk}<span className="ml-1.5 text-[11px] text-text-muted">{p.tipe_penjualan}</span></span>
                              <input type="number" min="1" disabled={!selectedSessionProducts.includes(p.id_produk)} value={sessionQuotas[p.id_produk] ?? ""} onChange={(e) => setSessionQuotas((q) => ({ ...q, [p.id_produk]: e.target.value }))} placeholder="Kuota" className="h-8 w-20 rounded-[8px] border border-border px-2 text-xs" />
                            </label>
                            {p.tipe_penjualan === "PRE_ORDER" && selectedSessionProducts.includes(p.id_produk) && (
                              <div className="mt-2.5 grid grid-cols-2 gap-2">
                                <label className="text-[11px] font-semibold">Buka pesan<input type="datetime-local" value={preorderWindows[p.id_produk]?.buka ?? ""} onChange={(e) => setPreorderWindows((w) => ({ ...w, [p.id_produk]: { ...w[p.id_produk], buka: e.target.value } }))} className="mt-1 h-8 w-full rounded-[8px] border border-border px-2 text-[11px] font-normal" /></label>
                                <label className="text-[11px] font-semibold">Tutup pesan<input type="datetime-local" value={preorderWindows[p.id_produk]?.tutup ?? ""} onChange={(e) => setPreorderWindows((w) => ({ ...w, [p.id_produk]: { ...w[p.id_produk], tutup: e.target.value } }))} className="mt-1 h-8 w-full rounded-[8px] border border-border px-2 text-[11px] font-normal" /></label>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="md:col-span-2 xl:col-span-4">
                      {sessionMessage && <p role="status" className="mb-3 rounded-xl bg-surface-low px-3 py-2 text-xs font-medium">{sessionMessage}</p>}
                      <Button type="submit" size="sm" disabled={sessionLoading || !products.length}>{sessionLoading ? "Menyimpan…" : "Buat sesi"}</Button>
                    </div>
                  </form>
                </Card>

                <Card className="border border-border bg-surface" padding="none">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
                    <div>
                      <h2 className="font-[Poppins] text-sm font-semibold">Sesi organisasi</h2>
                      <p className="mt-0.5 text-xs text-text-muted">{sessionsTotal} sesi tercatat</p>
                    </div>
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="text-[11px] font-semibold text-text-secondary">
                        Dari<input type="date" value={sessionDateRange.dari} onChange={(e) => setSessionDateRange((range) => ({ ...range, dari: e.target.value }))} className="ml-1 h-8 rounded-[8px] border border-border bg-surface px-2 text-xs font-normal" />
                      </label>
                      <label className="text-[11px] font-semibold text-text-secondary">
                        Sampai<input type="date" value={sessionDateRange.sampai} onChange={(e) => setSessionDateRange((range) => ({ ...range, sampai: e.target.value }))} className="ml-1 h-8 rounded-[8px] border border-border bg-surface px-2 text-xs font-normal" />
                      </label>
                      <Button size="xs" onClick={() => {
                        if (sessionDateRange.dari && sessionDateRange.sampai && sessionDateRange.dari > sessionDateRange.sampai) {
                          setDateFilterError("Tanggal dari tidak boleh melewati tanggal sampai.");
                          return;
                        }
                        setDateFilterError("");
                        setSessionsPage(1);
                        setAppliedSessionDateRange({ ...sessionDateRange });
                      }}>Terapkan</Button>
                      <Button size="xs" variant="outline" disabled={!sessionDateRange.dari && !sessionDateRange.sampai} onClick={() => {
                        setDateFilterError("");
                        setSessionsPage(1);
                        setSessionDateRange({ dari: "", sampai: "" });
                        setAppliedSessionDateRange({ dari: "", sampai: "" });
                      }}>Reset</Button>
                    </div>
                    <ExportButtons disabled={sessionLoading || sessions.length === 0} onExportCsv={() => { const headers = ["ID Sesi", "Spot", "Tanggal Jualan", "Jam Mulai", "Jam Selesai", "Status", "Produk & Kuota"]; const rows = sessions.map((s) => [s.id_sesi, s.nama_spot ?? spotOptions.find((sp) => sp.id_spot === s.id_spot)?.nama_spot ?? `Spot ${s.id_spot}`, s.tanggal_jualan, s.jam_mulai.slice(0, 5), s.jam_selesai.slice(0, 5), s.status_sesi, (s.produk ?? s.items ?? []).map((item) => `${item.nama_produk ?? `Produk ${item.id_produk}`} (${item.kuota_sisa}/${item.kuota_awal})`).join("; ")]); exportToCsv(`sesi-org-${organisasiId}`, headers, rows); }} onExportXlsx={() => { const headers = ["ID Sesi", "Spot", "Tanggal Jualan", "Jam Mulai", "Jam Selesai", "Status", "Produk & Kuota"]; const rows = sessions.map((s) => [s.id_sesi, s.nama_spot ?? spotOptions.find((sp) => sp.id_spot === s.id_spot)?.nama_spot ?? `Spot ${s.id_spot}`, s.tanggal_jualan, s.jam_mulai.slice(0, 5), s.jam_selesai.slice(0, 5), s.status_sesi, (s.produk ?? s.items ?? []).map((item) => `${item.nama_produk ?? `Produk ${item.id_produk}`} (${item.kuota_sisa}/${item.kuota_awal})`).join("; ")]); exportToXlsx(`sesi-org-${organisasiId}`, [{ name: "Sesi Jualan", headers, rows }]); }} />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-[850px] w-full text-left text-sm">
                      <thead className="bg-surface-low text-xs text-text-muted">
                        <tr>{["ID", "Spot", "Tanggal", "Waktu", "Produk / kuota", "Status", "Aksi"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                      </thead>
                      <tbody>
                        {sessionLoading && <SkeletonTableRows cols={7} rows={5} />}
                        {!sessionLoading && !sessions.length && <tr><td colSpan={7} className="p-6 text-center text-text-muted">Belum ada sesi jualan.</td></tr>}
                        {!sessionLoading && sessions.map((session) => (
                          <tr key={session.id_sesi} className="border-t border-border">
                            <td className="px-4 py-3 font-medium">#{session.id_sesi}</td>
                            <td className="px-4 py-3">{session.nama_spot ?? spotOptions.find((s) => s.id_spot === session.id_spot)?.nama_spot ?? `Spot ${session.id_spot}`}</td>
                            <td className="px-4 py-3 text-xs">{session.tanggal_jualan}</td>
                            <td className="px-4 py-3 text-xs tabular-nums">{session.jam_mulai.slice(0, 5)}–{session.jam_selesai.slice(0, 5)}</td>
                            <td className="px-4 py-3 text-xs text-text-secondary">{(session.produk ?? session.items ?? []).map((item) => `${item.nama_produk ?? `Produk ${item.id_produk}`} (${item.kuota_sisa}/${item.kuota_awal})`).join(", ")}</td>
                            <td className="px-4 py-3"><Badge variant={session.status_sesi === "OPEN" ? "success" : session.status_sesi === "CLOSED" ? "danger" : "warning"}>{session.status_sesi}</Badge></td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1.5">
                                {session.status_sesi === "UPCOMING" && <Button size="xs" onClick={async () => { if (!token || !organisasiId) return; try { await openSellerSession(token, organisasiId, session.id_sesi); showToast(`Sesi #${session.id_sesi} dibuka.`, "success"); await loadSessions(); } catch (e) { const msg = e instanceof Error ? e.message : "Gagal membuka sesi."; setError(msg); showToast(msg, "error"); } }}>Buka</Button>}
                                {session.status_sesi === "OPEN" && <Button size="xs" variant="secondary" onClick={async () => { if (!token || !organisasiId) return; try { await closeSellerSession(token, organisasiId, session.id_sesi); showToast(`Sesi #${session.id_sesi} ditutup.`, "info"); await loadSessions(); } catch (e) { const msg = e instanceof Error ? e.message : "Gagal menutup sesi."; setError(msg); showToast(msg, "error"); } }}>Tutup</Button>}
                                {session.status_sesi === "UPCOMING" && <Button size="xs" variant="secondary" onClick={() => { const start = session.jam_mulai.slice(0, 5); const end = session.jam_selesai.slice(0, 5); setHoursStart(start); setHoursEnd(end); setModalFormError(""); setDialog({ kind: "edit_hours", sessionId: session.id_sesi, start, end }); }}>Edit jam</Button>}
                                {(session.status_sesi === "UPCOMING" || session.status_sesi === "OPEN") && <Button size="xs" variant="secondary" onClick={() => { const available = session.produk ?? session.items ?? []; if (!available.length) { showToast("Data produk sesi belum tersedia untuk tambah kuota.", "error"); return; } setQuotaProductId(String(available[0].id_sesi_produk)); setQuotaAmount("5"); setModalFormError(""); setDialog({ kind: "add_quota", sessionId: session.id_sesi, items: available.map((item) => ({ id_sesi_produk: item.id_sesi_produk, nama: item.nama_produk ?? `Produk ${item.id_produk}`, kuota_sisa: item.kuota_sisa })) }); }}>Tambah kuota</Button>}
                                {session.status_sesi === "UPCOMING" && <Button size="xs" variant="danger" onClick={() => setDialog({ kind: "delete_session", sessionId: session.id_sesi })}>Hapus</Button>}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar page={sessionsPage} total={sessionsTotal} pageSize={20} onPageChange={setSessionsPage} disabled={sessionLoading} />
                </Card>

                <QuotaRecommendationPanel />
              </div>
            )}

            {view === "cash" && (
              <div className="space-y-5">
                <Card className="border border-border bg-surface" padding="md">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <ProductThumb
                        src={activeOrg?.qris_url}
                        alt={`QRIS ${activeOrg?.nama_organisasi ?? "Organisasi"}`}
                        size="lg"
                        showPlaceholder
                        expandable
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-[Poppins] text-sm font-semibold">QRIS Pembayaran</h2>
                          <Badge variant={activeOrg?.qris_url ? "success" : "warning"}>
                            {activeOrg?.qris_url ? "Aktif" : "Belum diunggah"}
                          </Badge>
                        </div>
                        <p className="mt-1 max-w-xl text-xs text-text-muted">
                          {activeOrg?.qris_url
                            ? "Pembeli dapat memilih metode QRIS saat checkout dan memindai gambar ini. Klik gambar untuk memperbesar."
                            : "Belum ada QRIS. Pembeli saat ini hanya dapat memilih metode Cash / COD saat checkout."}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <label className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-surface-low px-3 text-xs font-semibold text-text-primary transition hover:bg-brand-container hover:text-brand ${qrisBusy ? "pointer-events-none opacity-50" : ""}`}>
                            <span>{qrisBusy ? "Mengunggah…" : activeOrg?.qris_url ? "Ganti QRIS" : "Unggah QRIS"}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              disabled={qrisBusy}
                              onChange={(e) => void handleQrisUpload(e)}
                              className="sr-only"
                            />
                          </label>
                          {activeOrg?.qris_url ? (
                            <Button
                              size="xs"
                              variant="danger"
                              disabled={qrisBusy}
                              onClick={() => void handleQrisRemove()}
                            >
                              Hapus QRIS
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card className="border border-border bg-surface" padding="md">
                  <div className="mb-3">
                    <h2 className="font-[Poppins] text-sm font-semibold">Filter &amp; ekspor kas</h2>
                    <p className="mt-0.5 text-xs text-text-muted">Kosongkan tanggal untuk menampilkan rentang 30 hari terakhir.</p>
                  </div>
                  <div className="grid gap-3 md:grid-cols-4">
                    <label className="text-xs font-semibold">Dari<input type="date" value={cashFilter.dari} onChange={(e) => setCashFilter((f) => ({ ...f, dari: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    <label className="text-xs font-semibold">Sampai<input type="date" value={cashFilter.sampai} onChange={(e) => setCashFilter((f) => ({ ...f, sampai: e.target.value }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" /></label>
                    <label className="text-xs font-semibold">Kelompok<select value={cashFilter.group} onChange={(e) => setCashFilter((f) => ({ ...f, group: e.target.value as typeof f.group }))} className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"><option value="hari">Per hari</option><option value="produk">Per produk</option><option value="sesi">Per sesi</option></select></label>
                    <div className="flex flex-wrap items-end gap-1.5">
                      <Button size="sm" onClick={() => void loadCash()} disabled={cashLoading}>{cashLoading ? "Memuat…" : "Terapkan"}</Button>
                      <ExportButtons size="sm" csvDisabled={!token || !organisasiId || cashLoading} xlsxDisabled={cashLoading || cashRows.length === 0} onExportCsv={async () => { if (!token || !organisasiId) return; try { const blob = await exportSellerCashCsv(token, organisasiId, cashFilter); downloadBlob(blob, `kas-danus-${cashFilter.group}.csv`); } catch (e) { setError(e instanceof Error ? e.message : "Ekspor CSV gagal."); } }} onExportXlsx={() => { const dimLabel = cashFilter.group === "hari" ? "Tanggal" : cashFilter.group === "produk" ? "Produk" : "Sesi"; const rows = cashRows.map((row) => [row.tanggal ?? row.nama_produk ?? row.nama_sesi ?? (row.id_sesi ? `Sesi #${row.id_sesi} (${row.tanggal_jualan ?? ""})` : "—"), row.jumlah_item ?? row.kuantitas ?? 0, row.omzet, row.modal, row.laba]); const totalOmzet = cashRows.reduce((s, r) => s + r.omzet, 0); const totalModal = cashRows.reduce((s, r) => s + r.modal, 0); const totalLaba = cashRows.reduce((s, r) => s + r.laba, 0); exportToXlsx(`kas-danus-${cashFilter.group}`, [{ name: "Rekap Kas", headers: [dimLabel, "Kuantitas", "Omzet", "Modal", "Laba"], rows }, { name: "Ringkasan", headers: ["Metrik", "Nilai"], rows: [["Total Omzet", totalOmzet], ["Total Modal", totalModal], ["Total Laba", totalLaba]] }]); }} />
                    </div>
                  </div>
                </Card>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Metric label="Omzet" value={money(cashRows.reduce((sum, row) => sum + row.omzet, 0))} note="Pesanan COMPLETED" />
                  <Metric label="Modal" value={money(cashRows.reduce((sum, row) => sum + row.modal, 0))} note="Harga modal × jumlah" />
                  <Metric label="Laba" value={money(cashRows.reduce((sum, row) => sum + row.laba, 0))} note="Omzet − modal" badge="Bersih" />
                </div>

                <Card className="border border-border bg-surface" padding="none">
                  <div className="border-b border-border px-5 py-4">
                    <h2 className="font-[Poppins] text-sm font-semibold">Rekap kas Danus</h2>
                    <p className="mt-0.5 text-xs text-text-muted">{cashRows.length} baris rekap · dikelompokkan per {cashFilter.group}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-[700px] w-full text-left text-sm">
                      <thead className="bg-surface-low text-xs text-text-muted">
                        <tr>{["Dimensi", "Jumlah item", "Omzet", "Modal", "Laba"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
                      </thead>
                      <tbody>
                        {cashLoading && <SkeletonTableRows cols={5} rows={5} />}
                        {!cashLoading && !cashRows.length && <tr><td colSpan={5} className="p-6 text-center text-text-muted">Belum ada transaksi COMPLETED pada filter ini.</td></tr>}
                        {!cashLoading && cashRows.slice((cashPage - 1) * 20, cashPage * 20).map((row, i) => (
                          <tr key={`${row.tanggal ?? row.nama_produk ?? row.nama_sesi ?? row.id_sesi}-${i}`} className="border-t border-border">
                            <td className="px-4 py-3 font-medium">{row.tanggal ?? row.nama_produk ?? row.nama_sesi ?? (row.id_sesi ? `Sesi #${row.id_sesi} (${row.tanggal_jualan ?? ""} ${(row.jam_mulai ?? "").slice(0, 5)})` : "—")}</td>
                            <td className="px-4 py-3 tabular-nums text-text-secondary">{row.jumlah_item ?? row.kuantitas ?? "—"}</td>
                            <td className="px-4 py-3 tabular-nums">{money(row.omzet)}</td>
                            <td className="px-4 py-3 tabular-nums text-text-secondary">{money(row.modal)}</td>
                            <td className="px-4 py-3 font-semibold tabular-nums text-brand">{money(row.laba)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar page={cashPage} total={cashRows.length} pageSize={20} onPageChange={setCashPage} disabled={cashLoading} />
                </Card>
              </div>
            )}
          </section>
        </main>
      </div>

      <nav aria-label="Navigasi seller mobile" className="fixed bottom-0 left-0 right-0 z-30 flex justify-around gap-1 border-t border-border bg-surface/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        {nav.map((item) => (
          <button
            type="button"
            key={item.id}
            aria-label={item.label}
            title={item.label}
            onClick={() => setView(item.id)}
            aria-current={view === item.id ? "page" : undefined}
            className={`flex min-h-12 flex-1 items-center justify-center rounded-xl px-1 transition focus-visible:outline-2 focus-visible:outline-brand ${
              view === item.id ? "bg-brand-container text-brand" : "text-text-muted hover:bg-surface-low"
            }`}
          >
            <Icon name={item.icon} size={21} />
          </button>
        ))}
      </nav>

      {/* Dialog terpadu pengganti window.confirm & window.prompt */}
      <ConfirmDialog
        key={dialog ? `${dialog.kind}-${"productId" in dialog ? dialog.productId : dialog.sessionId}` : "closed"}
        open={
          dialog !== null &&
          dialog.kind !== "edit_hours" &&
          dialog.kind !== "add_quota"
        }
        title={
          dialog?.kind === "add_variant"
            ? `Tambah varian · ${dialog.productName}`
            : dialog?.kind === "add_pickup"
              ? `Tambah metode pickup · ${dialog.productName}`
              : dialog?.kind === "remove_variant"
                ? `Hapus varian "${dialog.variantName}"?`
                : dialog?.kind === "remove_pickup"
                  ? `Hapus pickup "${dialog.pickupName}"?`
                  : "Hapus sesi jualan?"
        }
        description={
          dialog?.kind === "delete_session"
            ? "Sesi yang belum memiliki pesanan akan dihapus permanen."
            : dialog?.kind === "remove_variant" || dialog?.kind === "remove_pickup"
              ? "Pilihan ini tidak akan tersedia lagi pada pesanan berikutnya."
              : undefined
        }
        inputLabel={
          dialog?.kind === "add_variant"
            ? "Nama varian baru"
            : dialog?.kind === "add_pickup"
              ? "Metode pickup baru"
              : undefined
        }
        inputPlaceholder={
          dialog?.kind === "add_variant" ? "Contoh: Pedas Level 2" : "Contoh: Titip Gedung Kuliah"
        }
        variant={
          dialog?.kind === "remove_variant" ||
          dialog?.kind === "remove_pickup" ||
          dialog?.kind === "delete_session"
            ? "danger"
            : "primary"
        }
        confirmLabel={
          dialog?.kind === "add_variant" || dialog?.kind === "add_pickup"
            ? "Simpan"
            : "Ya, hapus"
        }
        busy={dialogBusy}
        onCancel={() => setDialog(null)}
        onConfirm={async (val) => {
          if (!token || !organisasiId || !dialog) return;
          setDialogBusy(true);
          try {
            if (dialog.kind === "add_variant") {
              await addProductVariant(token, organisasiId, dialog.productId, val);
              showToast(`Varian "${val}" ditambahkan.`, "success");
              await loadProducts();
            } else if (dialog.kind === "add_pickup") {
              await addProductPickup(token, organisasiId, dialog.productId, val);
              showToast(`Metode pickup "${val}" ditambahkan.`, "success");
              await loadProducts();
            } else if (dialog.kind === "remove_variant") {
              await removeProductVariant(token, organisasiId, dialog.productId, dialog.variantId);
              showToast("Varian dihapus.", "info");
              await loadProducts();
            } else if (dialog.kind === "remove_pickup") {
              await removeProductPickup(token, organisasiId, dialog.productId, dialog.pickupId);
              showToast("Metode pickup dihapus.", "info");
              await loadProducts();
            } else if (dialog.kind === "delete_session") {
              await deleteSellerSession(token, organisasiId, dialog.sessionId);
              showToast("Sesi jualan dihapus.", "info");
              await loadSessions();
            }
            setDialog(null);
          } catch (e) {
            const msg = e instanceof Error ? e.message : "Gagal memproses aksi.";
            setError(msg);
            showToast(msg, "error");
          } finally {
            setDialogBusy(false);
          }
        }}
      />

      {/* Modal Edit Jam Sesi */}
      {dialog?.kind === "edit_hours" ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-brand/40 p-4 backdrop-blur-[2px]"
          onClick={() => {
            if (!dialogBusy) setDialog(null);
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!token || !organisasiId) return;
              if (!hoursStart || !hoursEnd || hoursEnd <= hoursStart) {
                setModalFormError("Jam selesai harus lebih akhir dari jam mulai.");
                return;
              }
              setDialogBusy(true);
              setModalFormError("");
              try {
                await updateSellerSession(token, organisasiId, dialog.sessionId, {
                  jam_mulai: hoursStart,
                  jam_selesai: hoursEnd,
                });
                showToast("Jadwal sesi diperbarui.", "success");
                setDialog(null);
                await loadSessions();
              } catch (err) {
                setModalFormError(err instanceof Error ? err.message : "Gagal mengubah jadwal.");
              } finally {
                setDialogBusy(false);
              }
            }}
            className="w-full max-w-[400px] rounded-[24px] border border-border bg-surface p-5 shadow-2xl"
          >
            <h2 className="font-[Poppins] text-lg font-semibold text-brand">
              Ubah jadwal sesi #{dialog.sessionId}
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-text-secondary">
                Jam mulai
                <input
                  type="time"
                  required
                  value={hoursStart}
                  onChange={(e) => setHoursStart(e.target.value)}
                  className="mt-1.5 min-h-12 w-full rounded-[12px] border border-border bg-background px-3 text-[15px] text-text-primary"
                />
              </label>
              <label className="text-xs font-semibold text-text-secondary">
                Jam selesai
                <input
                  type="time"
                  required
                  value={hoursEnd}
                  onChange={(e) => setHoursEnd(e.target.value)}
                  className="mt-1.5 min-h-12 w-full rounded-[12px] border border-border bg-background px-3 text-[15px] text-text-primary"
                />
              </label>
            </div>
            {modalFormError ? (
              <p role="alert" className="mt-3 rounded-xl bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text">
                {modalFormError}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialog(null)} disabled={dialogBusy}>
                Batal
              </Button>
              <Button type="submit" disabled={dialogBusy}>
                {dialogBusy ? "Menyimpan…" : "Simpan jadwal"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Tambah Kuota Sesi */}
      {dialog?.kind === "add_quota" ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-brand/40 p-4 backdrop-blur-[2px]"
          onClick={() => {
            if (!dialogBusy) setDialog(null);
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!token || !organisasiId) return;
              const pid = Number(quotaProductId);
              const amt = Number(quotaAmount);
              if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(amt) || amt <= 0) {
                setModalFormError("Pilih produk dan masukkan jumlah tambahan minimal 1.");
                return;
              }
              setDialogBusy(true);
              setModalFormError("");
              try {
                await updateSellerSession(token, organisasiId, dialog.sessionId, {
                  tambah_kuota: [{ id_sesi_produk: pid, tambahan: amt }],
                });
                showToast(`Kuota ditambah +${amt} porsi.`, "success");
                setDialog(null);
                await loadSessions();
              } catch (err) {
                setModalFormError(err instanceof Error ? err.message : "Gagal menambah kuota.");
              } finally {
                setDialogBusy(false);
              }
            }}
            className="w-full max-w-[400px] rounded-[24px] border border-border bg-surface p-5 shadow-2xl"
          >
            <h2 className="font-[Poppins] text-lg font-semibold text-brand">
              Tambah kuota sesi #{dialog.sessionId}
            </h2>
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-text-secondary">
                Produk
                <select
                  value={quotaProductId}
                  onChange={(e) => setQuotaProductId(e.target.value)}
                  className="mt-1.5 min-h-12 w-full rounded-[12px] border border-border bg-background px-3 text-[15px] text-text-primary"
                >
                  {dialog.items.map((item) => (
                    <option key={item.id_sesi_produk} value={item.id_sesi_produk}>
                      {item.nama} (sisa {item.kuota_sisa})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-text-secondary">
                Tambahan kuota
                <input
                  type="number"
                  min={1}
                  required
                  value={quotaAmount}
                  onChange={(e) => setQuotaAmount(e.target.value)}
                  className="mt-1.5 min-h-12 w-full rounded-[12px] border border-border bg-background px-3 text-[15px] text-text-primary"
                />
              </label>
            </div>
            {modalFormError ? (
              <p role="alert" className="mt-3 rounded-xl bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text">
                {modalFormError}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialog(null)} disabled={dialogBusy}>
                Batal
              </Button>
              <Button type="submit" disabled={dialogBusy}>
                {dialogBusy ? "Menyimpan…" : "Tambah kuota"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
      <Drawer
        open={selectedOrder !== null}
        onClose={() => setSelectedOrder(null)}
        side="right"
        title={selectedOrder ? `Detail Pesanan #${selectedOrder.id_pesanan}` : "Detail Pesanan"}
        subtitle={selectedOrder ? `${selectedOrder.nama_buyer} · ${selectedOrder.nim}` : undefined}
      >
        {selectedOrder ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-border bg-surface-low p-3.5">
              <div>
                <p className="text-xs text-text-muted">Status saat ini</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={statusVariant(selectedOrder.status_pesanan)}>
                    {statusLabel[selectedOrder.status_pesanan]}
                  </Badge>
                  {selectedOrder.status_pesanan === "PENDING" &&
                  selectedOrder.metode_bayar === "QRIS" &&
                  selectedOrder.buyer_konfirmasi_bayar_pada ? (
                    <Badge variant="info">Buyer sudah bayar</Badge>
                  ) : null}
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-text-muted">Kode pickup</p>
                <p className="mt-0.5 font-mono text-base font-bold tracking-wider text-brand">
                  {selectedOrder.kode_pengambilan}
                </p>
              </div>
            </div>

            <div className="divide-y divide-border rounded-[14px] border border-border bg-surface px-4 text-sm">
              <div className="flex justify-between py-2.5">
                <span className="text-text-muted">Jadwal sesi</span>
                <span className="font-medium">
                  {selectedOrder.tanggal_jualan} · {selectedOrder.jam_mulai.slice(0, 5)}–{selectedOrder.jam_selesai.slice(0, 5)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-text-muted">Metode bayar</span>
                <span className="font-medium">{selectedOrder.metode_bayar === "CASH_COD" ? "Cash / COD" : "QRIS"}</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-text-muted">Jumlah item</span>
                <span className="font-medium">{selectedOrder.jumlah_item} porsi</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-text-muted">Total bayar</span>
                <span className="font-bold text-brand">{money(selectedOrder.total_bayar)}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {selectedOrder.status_pesanan === "PENDING" ? (
                <>
                  <Button
                    size="sm"
                    onClick={async () => {
                      const ok = await handleOrderAction(selectedOrder, "payment");
                      if (ok) setSelectedOrder(null);
                    }}
                  >
                    Konfirmasi bayar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const ok = await handleOrderAction(selectedOrder, "cancel");
                      if (ok) setSelectedOrder(null);
                    }}
                  >
                    Batalkan
                  </Button>
                </>
              ) : null}
              {selectedOrder.status_pesanan === "PAID" ? (
                <>
                  <Button
                    size="sm"
                    onClick={async () => {
                      const ok = await handleOrderAction(selectedOrder, "ready");
                      if (ok) setSelectedOrder(null);
                    }}
                  >
                    Siapkan
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const ok = await handleOrderAction(selectedOrder, "cancel");
                      if (ok) setSelectedOrder(null);
                    }}
                  >
                    Batalkan
                  </Button>
                </>
              ) : null}
              {selectedOrder.status_pesanan === "READY_TO_PICKUP" ? (
                <Button
                  size="sm"
                  onClick={async () => {
                    const ok = await handleOrderAction(selectedOrder, "complete");
                    if (ok) setSelectedOrder(null);
                  }}
                >
                  Selesaikan pickup
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}

function OrderTable({
  orders,
  loading,
  onAction,
  onSelect,
  embedded = false,
  page = 1,
  total,
  onPageChange,
}: {
  orders: SellerOrder[];
  loading: boolean;
  onAction: (order: SellerOrder, action: "payment" | "ready" | "complete" | "cancel") => Promise<boolean>;
  onSelect?: (order: SellerOrder) => void;
  embedded?: boolean;
  page?: number;
  total?: number;
  onPageChange?: (nextPage: number) => void;
}) {
  const [sortBy, setSortBy] = useState<{ field: "id" | "tanggal" | "total"; dir: "asc" | "desc" }>({
    field: "id",
    dir: "desc",
  });

  const sortedOrders = useMemo(() => {
    const copy = [...orders];
    copy.sort((a, b) => {
      const cmp =
        sortBy.field === "id"
          ? a.id_pesanan - b.id_pesanan
          : sortBy.field === "total"
            ? a.total_bayar - b.total_bayar
            : `${a.tanggal_jualan} ${a.jam_mulai}`.localeCompare(`${b.tanggal_jualan} ${b.jam_mulai}`);
      return sortBy.dir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [orders, sortBy]);

  const toggleSort = (field: "id" | "tanggal" | "total") => {
    setSortBy((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { field, dir: "desc" },
    );
  };

  return (
    <div className={embedded ? "" : "mt-5 overflow-hidden rounded-[20px] border border-border bg-surface"}>
      <div className="overflow-x-auto">
        <table className="min-w-[850px] w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-surface-low text-xs text-text-muted">
            <tr>
              <th className="px-5 py-3">
                <button type="button" onClick={() => toggleSort("id")} className="font-semibold hover:text-brand">
                  ID pesanan {sortBy.field === "id" ? (sortBy.dir === "asc" ? "↑" : "↓") : ""}
                </button>
              </th>
              <th className="px-5 py-3">Pembeli</th>
              <th className="px-5 py-3">
                <button type="button" onClick={() => toggleSort("tanggal")} className="font-semibold hover:text-brand">
                  Tanggal jualan {sortBy.field === "tanggal" ? (sortBy.dir === "asc" ? "↑" : "↓") : ""}
                </button>
              </th>
              <th className="px-5 py-3">
                <button type="button" onClick={() => toggleSort("total")} className="font-semibold hover:text-brand">
                  Total {sortBy.field === "total" ? (sortBy.dir === "asc" ? "↑" : "↓") : ""}
                </button>
              </th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Aksi</th>
            </tr>
          </thead>

          <tbody>
            {loading && <SkeletonTableRows cols={6} rows={5} />}

            {!loading && sortedOrders.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-text-muted">
                  Tidak ada pesanan ditemukan.
                </td>
              </tr>
            )}

            {!loading &&
              sortedOrders.map((order) => (
                <tr key={order.id_pesanan} className="border-t border-border transition-colors hover:bg-surface-low/60">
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

                  <td className="px-5 py-3">
                    <p className="font-semibold">{money(order.total_bayar)}</p>
                    <p className="text-[11px] text-text-muted">{order.metode_bayar === "CASH_COD" ? "Cash / COD" : "QRIS"}</p>
                  </td>

                  <td className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={statusVariant(order.status_pesanan)}>{statusLabel[order.status_pesanan]}</Badge>
                      {order.status_pesanan === "PENDING" && order.metode_bayar === "QRIS" && (
                        order.buyer_konfirmasi_bayar_pada ? (
                          <Badge variant="info">Buyer sudah bayar</Badge>
                        ) : (
                          <span className="text-[11px] text-text-muted">Belum bayar</span>
                        )
                      )}
                    </div>
                  </td>

                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {order.status_pesanan === "PENDING" && (
                        <>
                          <Button variant="secondary" size="xs" onClick={() => void onAction(order, "payment")}>
                            Konfirmasi bayar
                          </Button>

                          <Button variant="outline" size="xs" onClick={() => void onAction(order, "cancel")}>
                            Batalkan
                          </Button>
                        </>
                      )}

                      {order.status_pesanan === "PAID" && (
                        <>
                          <Button variant="secondary" size="xs" onClick={() => void onAction(order, "ready")}>
                            Siapkan
                          </Button>

                          <Button variant="outline" size="xs" onClick={() => void onAction(order, "cancel")}>
                            Batalkan
                          </Button>
                        </>
                      )}

                      {order.status_pesanan === "READY_TO_PICKUP" && (
                        <Button variant="secondary" size="xs" onClick={() => void onAction(order, "complete")}>
                          Selesaikan
                        </Button>
                      )}

                      {order.status_pesanan === "COMPLETED" && <span className="text-xs text-text-muted">Selesai</span>}

                      {order.status_pesanan === "CANCELLED" && <span className="text-xs text-text-muted">Dibatalkan</span>}

                      {onSelect ? (
                        <Button variant="outline" size="xs" onClick={() => onSelect(order)}>
                          Detail
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!embedded && onPageChange && typeof total === "number" ? (
        <PaginationBar page={page} total={total} pageSize={20} onPageChange={onPageChange} disabled={loading} />
      ) : null}
    </div>
  );
}
