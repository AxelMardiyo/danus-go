import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BuyerNav } from "../../components/layout/BuyerNav";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import Drawer from "../../components/ui/Drawer";
import EmptyState from "../../components/ui/EmptyState";
import Icon from "../../components/ui/Icon";
import ProductThumb from "../../components/ui/ProductThumb";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toastContext";
import { useAuth } from "../../contexts/AuthContext";
import {
  cancelBuyerOrder,
  createBuyerOrder,
  getBuyerOrders,
  getRadar,
  getRadarSessionDetail,
  type BuyerOrder,
  type BuyerOrderStatus,
  type PaymentMethod,
  type RadarProduct,
  type RadarSession,
  type RadarSessionDetail,
} from "../../services/buyerService";
import CheckoutPage, { type CheckoutCartItem } from "./CheckoutPage";

type ViewMode = "radar" | "stand" | "checkout" | "orders";

interface MasterOption {
  id: number;
  label: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

const CATEGORY_TABS: { value: string; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "MAKANAN_BERAT", label: "Makanan Berat" },
  { value: "SNACK", label: "Snack" },
  { value: "MINUMAN", label: "Minuman" },
  { value: "MERCHANDISE", label: "Merchandise" },
];

const CATEGORY_LABELS: Record<string, string> = {
  MAKANAN_BERAT: "Makanan Berat",
  SNACK: "Snack",
  MINUMAN: "Minuman",
  MERCHANDISE: "Merchandise",
};

const ORDER_STATUS_META: Record<
  BuyerOrderStatus,
  { label: string; variant: "success" | "warning" | "danger" | "info" | "neutral" }
> = {
  PENDING: { label: "Menunggu Bayar", variant: "warning" },
  PAID: { label: "Sudah Dibayar", variant: "info" },
  READY_TO_PICKUP: { label: "Siap Diambil", variant: "success" },
  COMPLETED: { label: "Selesai", variant: "neutral" },
  CANCELLED: { label: "Dibatalkan", variant: "danger" },
};

const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

function quotaBadgeVariant(
  badge?: string,
  kuotaSisa?: number,
): "success" | "warning" | "danger" | "neutral" {
  if ((kuotaSisa ?? 0) <= 0 || badge?.toLowerCase().includes("habis")) return "danger";
  if (badge?.toLowerCase().includes("banyak")) return "success";
  if (badge?.toLowerCase().includes("sedang") || badge?.toLowerCase().includes("menipis")) {
    return "warning";
  }
  return "neutral";
}

function formatClosingCountdown(tanggal: string, jamSelesai: string, nowMs: number): string {
  const normalizedTime = jamSelesai.length === 5 ? `${jamSelesai}:00` : jamSelesai;
  const target = new Date(`${tanggal}T${normalizedTime}+07:00`).getTime();
  if (Number.isNaN(target)) return `Tutup ${jamSelesai.slice(0, 5)} WIB`;
  const diffSec = Math.floor((target - nowMs) / 1000);
  if (diffSec <= 0) return "Sesi segera berakhir";
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (hours > 0) return `Tutup ${hours}j ${mins}m lagi`;
  return `Tutup ${Math.max(1, mins)} mnt lagi`;
}

function formatExpiryCountdown(kedaluwarsaPada: string | null, nowMs: number): string | null {
  if (!kedaluwarsaPada) return null;
  const target = new Date(kedaluwarsaPada).getTime();
  if (Number.isNaN(target)) return null;
  const diffSec = Math.max(0, Math.floor((target - nowMs) / 1000));
  if (diffSec === 0) return "Batas waktu pembayaran habis";
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `Bayar dalam ${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatOrderTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isPreOrderWindowOpen(
  product: RadarProduct,
  nowMs: number,
): { open: boolean; note?: string } {
  if (product.tipe_penjualan !== "PRE_ORDER") return { open: true };
  if (!product.buka_pesan_pada || !product.tutup_pesan_pada) {
    return { open: product.status_stok !== "HABIS" };
  }
  const start = new Date(product.buka_pesan_pada).getTime();
  const end = new Date(product.tutup_pesan_pada).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return { open: true };
  const closeTime = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(end));
  if (nowMs < start) {
    const openTime = new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(start));
    return { open: false, note: `PO dibuka ${openTime} WIB` };
  }
  if (nowMs > end) {
    return { open: false, note: `PO ditutup ${closeTime} WIB` };
  }
  return { open: true, note: `PO s/d ${closeTime} WIB` };
}

async function fetchMasterList<T extends Record<string, unknown>>(
  path: string,
  token: string,
): Promise<T[]> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!response.ok) return [];
  const body = (await response.json().catch(() => null)) as { data?: T[] } | T[] | null;
  if (!body) return [];
  return Array.isArray(body) ? body : body.data ?? [];
}

export default function BuyerPage() {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab: ViewMode = searchParams.get("tab") === "orders" ? "orders" : "radar";
  const [view, setView] = useState<ViewMode>(initialTab);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Radar state & server filters
  const [sessions, setSessions] = useState<RadarSession[]>([]);
  const [radarLoading, setRadarLoading] = useState(true);
  const [radarError, setRadarError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [fakultasId, setFakultasId] = useState("");
  const [spotId, setSpotId] = useState("");
  const [hargaMin, setHargaMin] = useState("");
  const [hargaMax, setHargaMax] = useState("");
  const [sortBy, setSortBy] = useState<"tutup" | "kuota">("tutup");
  const [fakultasOptions, setFakultasOptions] = useState<MasterOption[]>([]);
  const [spotOptions, setSpotOptions] = useState<MasterOption[]>([]);

  // Detail Stand state (fetched via GET /sesi/{id_sesi})
  const [selectedSessionSummary, setSelectedSessionSummary] = useState<RadarSession | null>(null);
  const [sessionDetail, setSessionDetail] = useState<RadarSessionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [selectedVarian, setSelectedVarian] = useState<Record<number, number | undefined>>({});
  const [selectedPickup, setSelectedPickup] = useState<Record<number, number | undefined>>({});

  // Cart & Checkout state
  const [cart, setCart] = useState<CheckoutCartItem[]>([]);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  // Orders state
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [orderTab, setOrderTab] = useState<"active" | "history">("active");
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [pendingSwitchEntry, setPendingSwitchEntry] = useState<CheckoutCartItem | null>(null);

  const firstName = user?.nama?.trim().split(/\s+/)[0] || "Sobat Danus";

  const radarParams = useMemo(() => {
    const parsedMin = hargaMin.trim() ? Number(hargaMin) : undefined;
    const parsedMax = hargaMax.trim() ? Number(hargaMax) : undefined;
    return {
      id_fakultas: fakultasId ? Number(fakultasId) : undefined,
      id_spot: spotId ? Number(spotId) : undefined,
      kategori: selectedCategory || undefined,
      harga_min: parsedMin !== undefined && !Number.isNaN(parsedMin) ? parsedMin : undefined,
      harga_max: parsedMax !== undefined && !Number.isNaN(parsedMax) ? parsedMax : undefined,
      sort: sortBy,
      limit: 50,
    };
  }, [fakultasId, spotId, selectedCategory, hargaMin, hargaMax, sortBy]);

  const reloadRadar = useCallback(async () => {
    if (!token) return;
    try {
      const response = await getRadar(token, radarParams);
      setSessions(response.data);
      setRadarError("");
    } catch (e) {
      setRadarError(e instanceof Error ? e.message : "Gagal memuat radar jajanan.");
    } finally {
      setRadarLoading(false);
    }
  }, [token, radarParams]);

  const reloadOrders = useCallback(async () => {
    if (!token) return;
    try {
      const response = await getBuyerOrders(token, { limit: 50 });
      setOrders(response.data);
      setOrdersError("");
    } catch (e) {
      setOrdersError(e instanceof Error ? e.message : "Gagal memuat pesanan.");
    } finally {
      setOrdersLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([
      fetchMasterList<{ id_fakultas: number; nama_fakultas: string }>("/master/fakultas", token),
      fetchMasterList<{ id_spot: number; nama_spot: string }>("/master/spot", token),
    ]).then(([fakultasList, spotList]) => {
      if (!active) return;
      setFakultasOptions(
        fakultasList.map((item) => ({
          id: Number(item.id_fakultas),
          label: String(item.nama_fakultas),
        })),
      );
      setSpotOptions(
        spotList.map((item) => ({
          id: Number(item.id_spot),
          label: String(item.nama_spot),
        })),
      );
    });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;

    const loadInitial = () => {
      getRadar(token, radarParams)
        .then((res) => {
          if (!active) return;
          setSessions(res.data);
          setRadarError("");
          setRadarLoading(false);
        })
        .catch((e: Error) => {
          if (!active) return;
          setRadarError(e.message || "Gagal memuat radar jajanan.");
          setRadarLoading(false);
        });
    };

    loadInitial();
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      if (view === "radar" || view === "stand") {
        loadInitial();
      }
      if (view === "stand" && selectedSessionSummary?.id_sesi) {
        getRadarSessionDetail(token, selectedSessionSummary.id_sesi)
          .then((detail) => {
            if (active) setSessionDetail(detail);
          })
          .catch(() => {
            // Abaikan error polling latar
          });
      }
    }, 10000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token, radarParams, view, selectedSessionSummary?.id_sesi]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const loadOrdersSilent = () => {
      getBuyerOrders(token, { limit: 50 })
        .then((res) => {
          if (!active) return;
          setOrders(res.data);
          setOrdersError("");
          setOrdersLoading(false);
        })
        .catch((e: Error) => {
          if (!active) return;
          setOrdersError(e.message || "Gagal memuat pesanan.");
          setOrdersLoading(false);
        });
    };

    loadOrdersSilent();
    const interval = window.setInterval(() => {
      if (document.hidden || view !== "orders") return;
      loadOrdersSilent();
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token, view]);

  const loadStandDetail = useCallback(
    async (idSesi: number) => {
      if (!token) return;
      setDetailLoading(true);
      setDetailError("");
      try {
        const detail = await getRadarSessionDetail(token, idSesi);
        setSessionDetail(detail);
        setSelectedVarian((prev) => {
          const next = { ...prev };
          for (const item of detail.produk) {
            if (next[item.id_sesi_produk] === undefined && item.varian?.length) {
              next[item.id_sesi_produk] = item.varian[0].id_varian;
            }
          }
          return next;
        });
        setSelectedPickup((prev) => {
          const next = { ...prev };
          for (const item of detail.produk) {
            if (next[item.id_sesi_produk] === undefined && item.pickup?.length) {
              next[item.id_sesi_produk] = item.pickup[0].id_pickup;
            }
          }
          return next;
        });
      } catch (e) {
        setDetailError(e instanceof Error ? e.message : "Gagal memuat detail stand.");
      } finally {
        setDetailLoading(false);
      }
    },
    [token],
  );

  function openStand(session: RadarSession) {
    setSelectedSessionSummary(session);
    setSessionDetail(null);
    setView("stand");
    void loadStandDetail(session.id_sesi);
  }

  function switchMainTab(tab: "radar" | "orders") {
    setView(tab);
    if (tab === "orders") {
      setSearchParams({ tab: "orders" }, { replace: true });
      setOrdersLoading(true);
      void reloadOrders();
    } else {
      setSearchParams({}, { replace: true });
    }
  }

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions
      .map((session) => {
        const standMatches = [
          session.nama_organisasi,
          session.nama_spot,
          session.patokan_lokasi,
          session.nama_fakultas,
        ].some((field) => (field ?? "").toLowerCase().includes(q));
        if (standMatches) return session;
        const matchingProducts = (session.produk ?? []).filter((p) =>
          (p.nama_produk ?? "").toLowerCase().includes(q),
        );
        if (!matchingProducts.length) return null;
        return { ...session, produk: matchingProducts };
      })
      .filter((s): s is RadarSession => s !== null);
  }, [sessions, searchQuery]);

  const activeFilterCount =
    (fakultasId ? 1 : 0) +
    (spotId ? 1 : 0) +
    (hargaMin.trim() ? 1 : 0) +
    (hargaMax.trim() ? 1 : 0) +
    (sortBy !== "tutup" ? 1 : 0);

  const cartSessionId = cart[0]?.id_sesi ?? null;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  function buildItemKey(idSesiProduk: number, idVarian?: number, idPickup?: number) {
    return `${idSesiProduk}:${idVarian ?? "none"}:${idPickup ?? "none"}`;
  }

  function updateProductQuantity(
    session: RadarSession | RadarSessionDetail,
    product: RadarProduct,
    delta: number,
  ) {
    const varianId = product.varian?.length
      ? (selectedVarian[product.id_sesi_produk] ?? product.varian[0].id_varian)
      : undefined;
    const pickupId = product.pickup?.length
      ? (selectedPickup[product.id_sesi_produk] ?? product.pickup[0].id_pickup)
      : undefined;
    const key = buildItemKey(product.id_sesi_produk, varianId, pickupId);

    if (delta > 0 && cartSessionId !== null && cartSessionId !== session.id_sesi) {
      setPendingSwitchEntry({
        key,
        id_sesi: session.id_sesi,
        id_sesi_produk: product.id_sesi_produk,
        id_varian: varianId,
        id_pickup: pickupId,
        quantity: 1,
        product: {
          id_sesi: session.id_sesi,
          id_sesi_produk: product.id_sesi_produk,
          name: product.nama_produk,
          price: product.harga_jual,
          nama_organisasi: session.nama_organisasi,
          nama_spot: session.nama_spot,
          patokan_lokasi: session.patokan_lokasi,
          tanggal_jualan: session.tanggal_jualan,
          jam_mulai: session.jam_mulai,
          jam_selesai: session.jam_selesai,
          varian: product.varian,
          pickup: product.pickup,
        },
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (!existing) {
        if (delta <= 0 || product.kuota_sisa <= 0) return prev;
        return [
          ...prev,
          {
            key,
            id_sesi: session.id_sesi,
            id_sesi_produk: product.id_sesi_produk,
            id_varian: varianId,
            id_pickup: pickupId,
            quantity: 1,
            product: {
              id_sesi: session.id_sesi,
              id_sesi_produk: product.id_sesi_produk,
              name: product.nama_produk,
              price: product.harga_jual,
              nama_organisasi: session.nama_organisasi,
              nama_spot: session.nama_spot,
              patokan_lokasi: session.patokan_lokasi,
              tanggal_jualan: session.tanggal_jualan,
              jam_mulai: session.jam_mulai,
              jam_selesai: session.jam_selesai,
              varian: product.varian,
              pickup: product.pickup,
            },
          },
        ];
      }

      const nextQty = Math.min(product.kuota_sisa, existing.quantity + delta);
      if (nextQty <= 0) {
        return prev.filter((item) => item.key !== key);
      }
      return prev.map((item) => (item.key === key ? { ...item, quantity: nextQty } : item));
    });
  }

  async function handlePayOrder(method: PaymentMethod, pickupMap: Record<string, number | null>) {
    if (!token || !cart.length) return;
    setCheckoutBusy(true);
    setCheckoutError("");

    try {
      const mergedMap = new Map<
        string,
        { id_sesi_produk: number; jumlah: number; id_varian?: number; id_pickup?: number }
      >();

      for (const item of cart) {
        const chosenPickup = pickupMap[item.key] ?? item.id_pickup ?? undefined;
        const mergeKey = `${item.id_sesi_produk}:${item.id_varian ?? ""}:${chosenPickup ?? ""}`;
        const prev = mergedMap.get(mergeKey);
        if (prev) {
          prev.jumlah += item.quantity;
        } else {
          mergedMap.set(mergeKey, {
            id_sesi_produk: item.id_sesi_produk,
            jumlah: item.quantity,
            ...(item.id_varian ? { id_varian: item.id_varian } : {}),
            ...(chosenPickup ? { id_pickup: chosenPickup } : {}),
          });
        }
      }

      const created = await createBuyerOrder(token, {
        id_sesi: cart[0].id_sesi,
        metode_bayar: method,
        items: Array.from(mergedMap.values()),
      });

      setCart([]);
      setSelectedSessionSummary(null);
      setSessionDetail(null);
      void reloadRadar();
      void reloadOrders();
      showToast("Pesanan berhasil dibuat! Segera selesaikan pembayaran.", "success");
      navigate(`/pesanan/${created.id_pesanan}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal membuat pesanan.";
      setCheckoutError(msg);
      showToast(msg, "error");
      if (cart[0]?.id_sesi) {
        void loadStandDetail(cart[0].id_sesi);
      }
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function confirmCancelOrder() {
    if (!token || cancelTargetId === null) return;
    const idPesanan = cancelTargetId;
    setCancellingId(idPesanan);
    setOrdersError("");
    try {
      await cancelBuyerOrder(token, idPesanan);
      setCancelTargetId(null);
      showToast(`Pesanan #${idPesanan} berhasil dibatalkan.`, "info");
      await Promise.all([reloadOrders(), reloadRadar()]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal membatalkan pesanan.";
      setOrdersError(msg);
      showToast(msg, "error");
    } finally {
      setCancellingId(null);
    }
  }

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status_pesanan === "PENDING" ||
          o.status_pesanan === "PAID" ||
          o.status_pesanan === "READY_TO_PICKUP",
      ),
    [orders],
  );

  const historyOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status_pesanan === "COMPLETED" || o.status_pesanan === "CANCELLED",
      ),
    [orders],
  );

  // ==========================
  // VIEW: CHECKOUT (Buyer 4)
  // ==========================
  if (view === "checkout" && cart.length > 0) {
    return (
      <CheckoutPage
        items={cart}
        user={user}
        qrisUrl={sessionDetail?.qris_url ?? selectedSessionSummary?.qris_url ?? null}
        total={cartTotal}
        busy={checkoutBusy}
        error={checkoutError}
        onBack={() => {
          setCheckoutError("");
          setView("stand");
        }}
        onPay={(method, pickupMap) => {
          void handlePayOrder(method, pickupMap);
        }}
      />
    );
  }

  // ==========================
  // VIEW: DETAIL STAND (Buyer 3)
  // ==========================
  if (view === "stand" && selectedSessionSummary) {
    const activeSession = sessionDetail ?? selectedSessionSummary;
    const standCartItems = cart.filter((item) => item.id_sesi === activeSession.id_sesi);
    const standCartCount = standCartItems.reduce((sum, item) => sum + item.quantity, 0);
    const standCartTotal = standCartItems.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0,
    );

    return (
      <main className="min-h-screen bg-background pb-32 text-text-primary md:pb-28">
        <div className="mx-auto max-w-5xl px-4 pt-4 md:px-6 md:pt-6">
          <header className="flex min-h-11 items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Kembali ke radar jajanan"
                onClick={() => setView("radar")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-brand shadow-sm transition hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Icon name="arrowLeft" size={18} />
              </button>
              <span className="font-[Poppins] text-base font-semibold text-text-primary">
                Detail stand
              </span>
            </div>
            <Badge variant="info">{activeSession.nama_fakultas}</Badge>
          </header>

          {/* Stand Info Hero */}
          <section className="mt-4 rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
            <h1 className="font-[Poppins] text-2xl font-bold leading-[30px] text-brand">
              {activeSession.nama_organisasi}
            </h1>
            {sessionDetail?.nama_proker ? (
              <p className="mt-1 text-sm text-text-secondary">{sessionDetail.nama_proker}</p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-semibold leading-4 text-sage-text">
                <span className="h-2 w-2 rounded-full bg-sage-text" />
                {activeSession.status_sesi} ·{" "}
                {formatClosingCountdown(
                  activeSession.tanggal_jualan,
                  activeSession.jam_selesai,
                  nowMs,
                )}
              </span>
              <span className="text-xs font-semibold text-text-secondary">
                {activeSession.jam_mulai.slice(0, 5)}–{activeSession.jam_selesai.slice(0, 5)} WIB
              </span>
            </div>

            <div className="mt-3 rounded-xl bg-surface-low p-3.5 text-sm">
              <p className="font-semibold text-text-primary">{activeSession.nama_spot}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{activeSession.patokan_lokasi}</p>
            </div>
          </section>

          {cartSessionId !== null && cartSessionId !== activeSession.id_sesi ? (
            <div
              role="status"
              className="mt-3 rounded-xl bg-mustard-container px-3 py-2 text-xs font-medium leading-5 text-mustard-text sm:text-sm"
            >
              Keranjangmu saat ini berisi pesanan dari stand lain. Menambah menu di sini akan
              mengganti keranjang sebelumnya.
            </div>
          ) : null}

          {detailError ? (
            <div
              role="alert"
              className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm"
            >
              <span>{detailError}</span>
              <button
                type="button"
                onClick={() => void loadStandDetail(activeSession.id_sesi)}
                className="font-semibold underline"
              >
                Coba lagi
              </button>
            </div>
          ) : null}

          <div className="mt-5 flex items-center justify-between">
            <h2 className="font-[Poppins] text-base font-semibold">
              Daftar menu ({activeSession.produk.length})
            </h2>
            {detailLoading ? (
              <span className="text-xs text-text-secondary">Memuat varian &amp; pickup…</span>
            ) : null}
          </div>

          <div className="mt-3 space-y-3.5">
            {activeSession.produk.map((product) => {
              const currentVarian = product.varian?.length
                ? (selectedVarian[product.id_sesi_produk] ?? product.varian[0].id_varian)
                : undefined;
              const currentPickup = product.pickup?.length
                ? (selectedPickup[product.id_sesi_produk] ?? product.pickup[0].id_pickup)
                : undefined;
              const currentKey = buildItemKey(
                product.id_sesi_produk,
                currentVarian,
                currentPickup,
              );
              const currentQty =
                cart.find((item) => item.key === currentKey)?.quantity ?? 0;
              const totalProductQty = cart
                .filter((item) => item.id_sesi_produk === product.id_sesi_produk)
                .reduce((sum, item) => sum + item.quantity, 0);

              const poStatus = isPreOrderWindowOpen(product, nowMs);
              const soldOut = product.kuota_sisa <= 0 || product.status_stok === "HABIS";
              const canOrder = !soldOut && poStatus.open && !detailLoading;

              return (
                <article
                  key={product.id_sesi_produk}
                  className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <ProductThumb src={product.foto_url} alt={product.nama_produk} size="lg" expandable />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-surface-low px-2 py-0.5 text-[11px] font-medium leading-4 text-text-secondary">
                            {CATEGORY_LABELS[product.kategori] ?? product.kategori}
                          </span>
                          {product.tipe_penjualan === "PRE_ORDER" ? (
                            <span className="rounded-full bg-mustard-container px-2 py-0.5 text-[11px] font-semibold leading-4 text-mustard-text">
                              Pre-Order{poStatus.note ? ` · ${poStatus.note}` : ""}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-2 font-[Poppins] text-base font-semibold leading-6 text-text-primary">
                          {product.nama_produk}
                        </h3>
                        <p className="mt-0.5 text-sm font-bold text-brand">
                          {rupiah(product.harga_jual)}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={quotaBadgeVariant(product.badge_kuota, product.kuota_sisa)}
                      title={`Sisa ${product.kuota_sisa} (${product.badge_kuota})`}
                      aria-label={`Sisa ${product.kuota_sisa}`}
                      className="shrink-0 tabular-nums"
                    >
                      {product.kuota_sisa}
                    </Badge>
                  </div>

                  {/* Variant Pills (>= 44px touch height) */}
                  {product.varian && product.varian.length > 0 ? (
                    <div className="mt-3.5">
                      <p className="text-xs font-semibold text-text-secondary">Pilih varian</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {product.varian.map((v) => {
                          const isSelected = currentVarian === v.id_varian;
                          return (
                            <button
                              key={v.id_varian}
                              type="button"
                              onClick={() =>
                                setSelectedVarian((prev) => ({
                                  ...prev,
                                  [product.id_sesi_produk]: v.id_varian,
                                }))
                              }
                              className={`min-h-11 rounded-full border px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-brand ${
                                isSelected
                                  ? "border-brand bg-brand text-white"
                                  : "border-border bg-background text-text-primary hover:bg-surface-low"
                              }`}
                            >
                              {v.nama_varian}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Pickup Method Chips (>= 44px touch height) */}
                  {product.pickup && product.pickup.length > 0 ? (
                    <div className="mt-3.5">
                      <p className="text-xs font-semibold text-text-secondary">
                        Metode pengambilan
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {product.pickup.map((p) => {
                          const isSelected = currentPickup === p.id_pickup;
                          return (
                            <button
                              key={p.id_pickup}
                              type="button"
                              onClick={() =>
                                setSelectedPickup((prev) => ({
                                  ...prev,
                                  [product.id_sesi_produk]: p.id_pickup,
                                }))
                              }
                              className={`min-h-11 rounded-xl border px-3.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-brand ${
                                isSelected
                                  ? "border-brand bg-brand-container font-semibold text-brand"
                                  : "border-border bg-background text-text-secondary hover:bg-surface-low"
                              }`}
                            >
                              {p.metode_pickup}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Quantity Stepper (44px × 44px buttons) */}
                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                    <div className="text-xs text-text-secondary">
                      {!poStatus.open ? (
                        <span className="font-semibold text-terracotta-text">
                          {poStatus.note ?? "Di luar jam pre-order"}
                        </span>
                      ) : soldOut ? (
                        <span className="font-semibold text-terracotta-text">Stok habis</span>
                      ) : totalProductQty > currentQty ? (
                        <span>Total di keranjang: {totalProductQty}</span>
                      ) : (
                        <span>Atur jumlah</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        aria-label={`Kurangi ${product.nama_produk}`}
                        disabled={currentQty <= 0}
                        onClick={() => updateProductQuantity(activeSession, product, -1)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-base font-bold text-text-primary transition hover:bg-surface-low disabled:opacity-40"
                      >
                        −
                      </button>
                      <span
                        aria-live="polite"
                        className="min-w-7 text-center font-[Poppins] text-base font-semibold text-text-primary"
                      >
                        {currentQty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah ${product.nama_produk}`}
                        disabled={!canOrder || currentQty >= product.kuota_sisa}
                        onClick={() => updateProductQuantity(activeSession, product, 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-base font-bold text-white transition hover:bg-brand/90 disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Sticky Checkout Bar */}
        {standCartCount > 0 ? (
          <div className="fixed bottom-0 left-0 right-0 z-[var(--z-modal)] border-t border-border bg-surface/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 md:px-2">
              <div>
                <p className="text-xs font-medium text-text-secondary">
                  {standCartCount} item dipilih
                </p>
                <p className="font-[Poppins] text-base font-bold text-brand">
                  {rupiah(standCartTotal)}
                </p>
              </div>
              <Button
                size="lg"
                className="min-h-12 px-5 text-sm"
                onClick={() => {
                  setCheckoutError("");
                  setView("checkout");
                }}
              >
                <span>Lanjut Checkout</span>
                <Icon name="arrowRight" size={16} />
              </Button>
            </div>
          </div>
        ) : null}

        <ConfirmDialog
          open={pendingSwitchEntry !== null}
          title="Ganti stand di keranjang?"
          description="Keranjangmu masih berisi pesanan dari stand lain. Kosongkan keranjang sebelumnya dan pesan dari stand ini?"
          confirmLabel="Ya, ganti stand"
          cancelLabel="Batal"
          onCancel={() => setPendingSwitchEntry(null)}
          onConfirm={() => {
            if (pendingSwitchEntry) {
              setCart([pendingSwitchEntry]);
              showToast("Keranjang diperbarui untuk stand ini.", "info");
            }
            setPendingSwitchEntry(null);
          }}
        />
      </main>
    );
  }

  // ==========================
  // VIEW: PESANAN SAYA (Buyer 6)
  // ==========================
  if (view === "orders") {
    const displayedOrders = orderTab === "active" ? activeOrders : historyOrders;

    return (
      <main className="min-h-screen bg-background pb-24 text-text-primary md:pb-12">
        <BuyerNav
          active="orders"
          activeOrderCount={activeOrders.length}
          onSelectTab={(tab) => {
            if (tab === "radar" || tab === "orders") switchMainTab(tab);
          }}
        />
        <div className="mx-auto max-w-5xl px-4 pt-5 md:px-6 md:pt-7">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-[Poppins] text-2xl font-bold leading-[30px] text-text-primary">
                Pesanan saya
              </h1>
              <p className="mt-1 text-sm text-text-secondary">
                Pantau pembayaran &amp; kode pengambilan stand
              </p>
            </div>
            <Button
              variant="outline"
              size="md"
              aria-label="Muat ulang pesanan"
              title="Muat ulang"
              className="h-11 w-11 px-0"
              onClick={() => {
                setOrdersLoading(true);
                void reloadOrders();
              }}
              disabled={ordersLoading}
            >
              <Icon name="refresh" size={16} className={ordersLoading ? "animate-spin" : ""} />
            </Button>
          </header>

          {/* Subtabs: Aktif vs Riwayat (44px touch height) */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-[14px] bg-surface-low p-1">
            <button
              type="button"
              onClick={() => setOrderTab("active")}
              className={`min-h-11 rounded-[10px] px-3 text-sm font-semibold transition ${
                orderTab === "active"
                  ? "bg-surface text-brand shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Aktif ({activeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setOrderTab("history")}
              className={`min-h-11 rounded-[10px] px-3 text-sm font-semibold transition ${
                orderTab === "history"
                  ? "bg-surface text-brand shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Riwayat ({historyOrders.length})
            </button>
          </div>

          {ordersError ? (
            <div
              role="alert"
              className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm"
            >
              <span>{ordersError}</span>
              <button
                type="button"
                aria-label="Tutup pesan error"
                onClick={() => setOrdersError("")}
                className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {ordersLoading && orders.length === 0 ? (
              <>
                <SkeletonCard />
                <SkeletonCard />
              </>
            ) : displayedOrders.length === 0 ? (
              <div className="md:col-span-2">
                <EmptyState
                  icon="orders"
                  title={orderTab === "active" ? "Belum ada pesanan aktif" : "Belum ada riwayat pesanan"}
                  description={
                    orderTab === "active"
                      ? "Temukan jajanan danusan yang sedang buka di Radar Jajanan."
                      : "Pesanan yang selesai atau dibatalkan akan muncul di sini."
                  }
                  action={
                    orderTab === "active" ? (
                      <Button size="md" onClick={() => switchMainTab("radar")}>
                        Jelajahi Radar Jajanan
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              displayedOrders.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status_pesanan];
                const expiryText =
                  order.status_pesanan === "PENDING"
                    ? formatExpiryCountdown(order.kedaluwarsa_pada, nowMs)
                    : null;

                return (
                  <article
                    key={order.id_pesanan}
                    className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-text-secondary">
                          Pesanan #{order.id_pesanan} · {formatOrderTimestamp(order.waktu_pesan)}
                        </p>
                        <p className="mt-1 font-mono text-xl font-bold tracking-[2px] text-brand">
                          {order.kode_pengambilan}
                        </p>
                      </div>
                      <Badge
                        variant={
                          order.status_pesanan === "PENDING" && order.buyer_konfirmasi_bayar_pada
                            ? "info"
                            : statusMeta.variant
                        }
                      >
                        {order.status_pesanan === "PENDING" && order.buyer_konfirmasi_bayar_pada
                          ? "Menunggu Konfirmasi"
                          : statusMeta.label}
                      </Badge>
                    </div>

                    {expiryText ? (
                      <div className="mt-3 flex items-center gap-2 rounded-xl bg-mustard-container px-3 py-2.5 text-xs font-semibold text-mustard-text">
                        <Icon name="clock" size={16} />
                        <span>{expiryText}</span>
                      </div>
                    ) : null}

                    <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-3">
                      <span className="text-sm text-text-secondary">
                        {order.metode_bayar === "CASH_COD" ? "Cash / COD" : "QRIS"}
                      </span>
                      <span className="font-[Poppins] text-base font-bold text-text-primary">
                        {rupiah(order.total_bayar)}
                      </span>
                    </div>

                    <div className="mt-3.5 flex flex-wrap gap-2">
                      <Button
                        size="md"
                        variant={order.status_pesanan === "READY_TO_PICKUP" ? "primary" : "secondary"}
                        className="flex-1"
                        onClick={() => navigate(`/pesanan/${order.id_pesanan}`)}
                      >
                        {order.status_pesanan === "READY_TO_PICKUP"
                          ? "Tampilkan kode"
                          : "Lihat detail"}
                      </Button>
                      {order.status_pesanan === "PENDING" ? (
                        <Button
                          size="md"
                          variant="danger"
                          disabled={cancellingId === order.id_pesanan}
                          onClick={() => setCancelTargetId(order.id_pesanan)}
                        >
                          {cancellingId === order.id_pesanan ? "Membatalkan…" : "Batalkan"}
                        </Button>
                      ) : null}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

        <ConfirmDialog
          open={cancelTargetId !== null}
          title={`Batalkan pesanan #${cancelTargetId ?? ""}?`}
          description="Kuota produk akan langsung dikembalikan ke stand."
          confirmLabel="Ya, batalkan"
          cancelLabel="Kembali"
          variant="danger"
          busy={cancellingId !== null}
          onCancel={() => setCancelTargetId(null)}
          onConfirm={() => {
            void confirmCancelOrder();
          }}
        />
      </main>
    );
  }

  // ==========================
  // VIEW: RADAR JAJANAN (Buyer 2)
  // ==========================
  return (
    <main className="min-h-screen bg-background pb-24 text-text-primary md:pb-12">
      <BuyerNav
        active="radar"
        activeOrderCount={activeOrders.length}
        onSelectTab={(tab) => {
          if (tab === "radar" || tab === "orders") switchMainTab(tab);
        }}
      />
      <div className="mx-auto max-w-5xl px-4 pt-5 md:px-6 md:pt-7">
        {/* Top Greeting & Hero Title matching Figma Buyer 2 */}
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-text-secondary">Hai, {firstName}</p>
            <h1 className="mt-0.5 font-[Poppins] text-[30px] font-bold leading-[38px] tracking-[-0.25px] text-brand">
              Mau nyemil apa?
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2 pt-1">
            {user?.role === "SELLER" ? (
              <Button size="sm" variant="secondary" onClick={() => navigate("/seller")}>
                <Icon name="store" size={16} />
                <span>Seller</span>
              </Button>
            ) : null}
            {cartCount > 0 && selectedSessionSummary ? (
              <Button size="sm" variant="primary" onClick={() => openStand(selectedSessionSummary)}>
                Keranjang ({cartCount})
              </Button>
            ) : null}
          </div>
        </header>

        {/* Search & Filter Row (48px height, 15px input text to avoid iOS zoom) */}
        <div className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <Icon
              name="search"
              size={18}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari jajanan, spot, atau HMJ/BEM…"
              aria-label="Cari jajanan, spot, atau organisasi"
              className="min-h-12 w-full rounded-[14px] border border-border bg-surface pl-10 pr-11 text-base text-text-primary placeholder:text-text-secondary/75 outline-none focus:border-brand focus:ring-2 focus:ring-brand-container md:text-sm"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setSearchQuery("")}
                className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-text-secondary hover:bg-surface-low"
              >
                <Icon name="close" size={16} />
              </button>
            ) : null}
          </div>

          <button
            type="button"
            aria-expanded={showFilters}
            aria-label="Filter dan urutkan"
            onClick={() => setShowFilters((prev) => !prev)}
            className={`relative flex h-12 min-w-12 items-center justify-center gap-1.5 rounded-[14px] border px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-brand ${
              showFilters || activeFilterCount > 0
                ? "border-brand bg-brand-container text-brand"
                : "border-border bg-surface text-text-primary hover:bg-surface-low"
            }`}
          >
            <Icon name="sliders" size={18} />
            {activeFilterCount > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs font-bold text-white">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
        </div>

        {/* Filter Bottom-Sheet (Mobile) / Modal (Tablet & Desktop) */}
        <Drawer
          open={showFilters}
          onClose={() => setShowFilters(false)}
          side="bottom"
          title="Filter & Urutkan Radar"
          subtitle="Saring stand berdasarkan fakultas, spot, harga, atau urutan"
          footer={
            <div className="flex items-center gap-2.5">
              <Button
                size="md"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setRadarLoading(true);
                  setFakultasId("");
                  setSpotId("");
                  setHargaMin("");
                  setHargaMax("");
                  setSortBy("tutup");
                }}
              >
                Reset
              </Button>
              <Button size="md" className="flex-1" onClick={() => setShowFilters(false)}>
                {radarLoading ? "Memuat…" : `Terapkan (${filteredSessions.length})`}
              </Button>
            </div>
          }
        >
          <div className="grid gap-3.5">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-text-secondary">
                Fakultas
              </span>
              <select
                value={fakultasId}
                onChange={(e) => {
                  setRadarLoading(true);
                  setFakultasId(e.target.value);
                }}
                className="min-h-11 w-full rounded-[12px] border border-border bg-background px-3 text-base font-medium text-text-primary outline-none focus:border-brand md:text-sm"
              >
                <option value="">Semua fakultas</option>
                {fakultasOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-text-secondary">
                Spot Lokasi
              </span>
              <select
                value={spotId}
                onChange={(e) => {
                  setRadarLoading(true);
                  setSpotId(e.target.value);
                }}
                className="min-h-11 w-full rounded-[12px] border border-border bg-background px-3 text-base font-medium text-text-primary outline-none focus:border-brand md:text-sm"
              >
                <option value="">Semua spot</option>
                {spotOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-secondary">
                  Harga Min (Rp)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1000}
                  value={hargaMin}
                  onChange={(e) => {
                    setRadarLoading(true);
                    setHargaMin(e.target.value);
                  }}
                  placeholder="5000"
                  className="min-h-11 w-full rounded-[12px] border border-border bg-background px-3 text-base text-text-primary outline-none focus:border-brand md:text-sm"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-secondary">
                  Harga Max (Rp)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1000}
                  value={hargaMax}
                  onChange={(e) => {
                    setRadarLoading(true);
                    setHargaMax(e.target.value);
                  }}
                  placeholder="25000"
                  className="min-h-11 w-full rounded-[12px] border border-border bg-background px-3 text-base text-text-primary outline-none focus:border-brand md:text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-text-secondary">
                Urutkan
              </span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setRadarLoading(true);
                  setSortBy(e.target.value === "kuota" ? "kuota" : "tutup");
                }}
                className="min-h-11 w-full rounded-[12px] border border-border bg-background px-3 text-base font-medium text-text-primary outline-none focus:border-brand md:text-sm"
              >
                <option value="tutup">Segera tutup</option>
                <option value="kuota">Kuota terbanyak</option>
              </select>
            </label>
          </div>
        </Drawer>

        {/* Category Chips (min-h-11 = 44px touch height) */}
        <div
          role="tablist"
          aria-label="Filter kategori jajanan"
          className="mt-3.5 flex gap-2 overflow-x-auto pb-1"
        >
          {CATEGORY_TABS.map((cat) => {
            const selected = selectedCategory === cat.value;
            return (
              <button
                key={cat.label}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  if (selectedCategory !== cat.value) {
                    setRadarLoading(true);
                    setSelectedCategory(cat.value);
                  }
                }}
                className={`min-h-11 shrink-0 rounded-[12px] px-4 text-xs font-semibold tracking-[0.2px] transition focus-visible:outline-2 focus-visible:outline-brand ${
                  selected
                    ? "bg-brand text-white"
                    : "border border-border bg-surface text-text-secondary hover:bg-surface-low hover:text-text-primary"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <h2 className="font-[Poppins] text-[20px] font-semibold leading-[26px] text-text-primary">
            Sedang buka hari ini
          </h2>
          <button
            type="button"
            aria-label="Muat ulang radar"
            title="Muat ulang"
            onClick={() => {
              setRadarLoading(true);
              void reloadRadar();
            }}
            disabled={radarLoading}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-brand transition hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
          >
            <Icon name="refresh" size={16} className={radarLoading ? "animate-spin" : ""} />
          </button>
        </div>

        {radarError ? (
          <div
            role="alert"
            className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm"
          >
            <span>{radarError}</span>
            <button
              type="button"
              onClick={() => {
                setRadarLoading(true);
                void reloadRadar();
              }}
              className="font-semibold underline"
            >
              Coba lagi
            </button>
          </div>
        ) : null}

        {/* Stand Cards List */}
        <div className="mt-3.5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {radarLoading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : filteredSessions.length === 0 ? (
            <div className="md:col-span-2">
              <EmptyState
                icon="radar"
                title="Belum ada stand yang sesuai"
                description="Coba ubah kata kunci pencarian atau reset filter kategori dan fakultas."
                action={
                  searchQuery || selectedCategory || activeFilterCount > 0 ? (
                    <Button
                      size="md"
                      variant="secondary"
                      onClick={() => {
                        setRadarLoading(true);
                        setSearchQuery("");
                        setSelectedCategory("");
                        setFakultasId("");
                        setSpotId("");
                        setHargaMin("");
                        setHargaMax("");
                        setSortBy("tutup");
                      }}
                    >
                      Tampilkan semua stand
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            filteredSessions.map((session) => {
              const visibleProducts = session.produk.slice(0, 4);
              const extraCount = session.produk.length - visibleProducts.length;

              return (
                <article
                  key={session.id_sesi}
                  className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)] transition hover:border-brand/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="info">{session.nama_fakultas}</Badge>
                        <span className="text-xs font-semibold text-mustard-text">
                          {formatClosingCountdown(
                            session.tanggal_jualan,
                            session.jam_selesai,
                            nowMs,
                          )}
                        </span>
                      </div>
                      <h3 className="mt-2 font-[Poppins] text-base font-bold leading-6 text-text-primary">
                        {session.nama_organisasi}
                      </h3>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {session.nama_spot} · {session.patokan_lokasi}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="rounded-lg bg-surface-low px-2.5 py-1 text-xs font-semibold text-text-primary">
                        {session.total_kuota_sisa} porsi
                      </span>
                      <p className="mt-1 text-xs text-text-secondary">
                        {session.jam_mulai.slice(0, 5)}–{session.jam_selesai.slice(0, 5)}
                      </p>
                    </div>
                  </div>

                  {/* Product Preview List */}
                  <ul className="mt-3 divide-y divide-border/70 rounded-xl bg-background px-3.5">
                    {visibleProducts.map((product) => {
                      const poInfo = isPreOrderWindowOpen(product, nowMs);
                      return (
                        <li
                          key={product.id_sesi_produk}
                          className="flex items-center justify-between gap-2.5 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ProductThumb src={product.foto_url} alt={product.nama_produk} size="sm" expandable />
                            <div className="min-w-0">
                              <p className="line-clamp-2 text-sm font-semibold leading-snug text-text-primary">
                                {product.nama_produk}
                              </p>
                              <p className="mt-0.5 text-sm font-semibold text-brand">
                                {rupiah(product.harga_jual)}
                                {product.tipe_penjualan === "PRE_ORDER" ? (
                                  <span className="ml-1.5 text-xs font-medium text-text-secondary">
                                    · {poInfo.note ?? "Pre-Order"}
                                  </span>
                                ) : null}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant={quotaBadgeVariant(product.badge_kuota, product.kuota_sisa)}
                            title={`Sisa ${product.kuota_sisa} (${product.badge_kuota})`}
                            aria-label={`Sisa ${product.kuota_sisa}`}
                            className="shrink-0 tabular-nums"
                          >
                            {product.kuota_sisa}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>

                  {extraCount > 0 ? (
                    <p className="mt-2 text-center text-xs font-medium text-text-secondary">
                      +{extraCount} menu lainnya di stand ini
                    </p>
                  ) : null}

                  <Button
                    fullWidth
                    size="md"
                    variant="secondary"
                    className="mt-3"
                    onClick={() => openStand(session)}
                  >
                    <span>Buka Stand &amp; Pesan</span>
                    <Icon name="arrowRight" size={16} />
                  </Button>
                </article>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}
