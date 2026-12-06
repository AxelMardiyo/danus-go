import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BuyerNav } from "../../components/layout/BuyerNav";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import Icon from "../../components/ui/Icon";
import ProductThumb from "../../components/ui/ProductThumb";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toastContext";
import { useAuth } from "../../contexts/AuthContext";
import {
  cancelBuyerOrder,
  confirmBuyerQrisPayment,
  getBuyerOrderDetail,
  type BuyerOrderDetail,
  type BuyerOrderStatus,
} from "../../services/buyerService";

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const STATUS_META: Record<
  BuyerOrderStatus,
  {
    label: string;
    badge: "success" | "warning" | "danger" | "info" | "neutral";
    bannerClass: string;
    description: string;
  }
> = {
  PENDING: {
    label: "Menunggu Pembayaran",
    badge: "warning",
    bannerClass: "border-mustard/30 bg-mustard-container text-mustard-text",
    description: "Segera selesaikan pembayaran ke stand sebelum batas waktu berakhir.",
  },
  PAID: {
    label: "Sudah Dibayar",
    badge: "info",
    bannerClass: "border-brand/20 bg-brand-container text-brand",
    description: "Pembayaran telah dicatat panitia. Pesanan sedang disiapkan.",
  },
  READY_TO_PICKUP: {
    label: "Siap Diambil",
    badge: "success",
    bannerClass: "border-sage-text/20 bg-sage text-sage-text",
    description: "Pesanan sudah siap! Tunjukkan kode pengambilan di bawah ke panitia stand.",
  },
  COMPLETED: {
    label: "Selesai",
    badge: "neutral",
    bannerClass: "border-border bg-surface-low text-text-primary",
    description: "Pesanan telah selesai diambil. Terima kasih telah berdanus!",
  },
  CANCELLED: {
    label: "Dibatalkan",
    badge: "danger",
    bannerClass: "border-terracotta/30 bg-terracotta-container text-terracotta-text",
    description: "Pesanan dibatalkan dan kuota telah dikembalikan ke stand.",
  },
};

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatExpiry(kedaluwarsaPada: string | null, nowMs: number): string | null {
  if (!kedaluwarsaPada) return null;
  const target = new Date(kedaluwarsaPada).getTime();
  if (Number.isNaN(target)) return null;
  const diffSec = Math.max(0, Math.floor((target - nowMs) / 1000));
  if (diffSec === 0) return "Batas waktu pembayaran habis";
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `Sisa waktu bayar ${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function BuyerOrderDetailPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const { id } = useParams();
  const navigate = useNavigate();
  const orderId = Number(id);
  const isValidOrderId = Number.isInteger(orderId) && orderId > 0;

  const [order, setOrder] = useState<BuyerOrderDetail | null>(null);
  const [loading, setLoading] = useState(isValidOrderId);
  const [error, setError] = useState(isValidOrderId ? "" : "ID pesanan tidak valid.");
  const [busy, setBusy] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    if (!token || !isValidOrderId) return;
    setLoading(true);
    setError("");
    try {
      const detail = await getBuyerOrderDetail(token, orderId);
      setOrder(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat detail pesanan.");
    } finally {
      setLoading(false);
    }
  }, [token, orderId, isValidOrderId]);

  useEffect(() => {
    if (!token || !isValidOrderId) return;
    let active = true;
    getBuyerOrderDetail(token, orderId)
      .then((detail) => {
        if (!active) return;
        setOrder(detail);
        setError("");
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!active) return;
        setError(e.message || "Gagal memuat detail pesanan.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, orderId, isValidOrderId]);

  const orderStatus = order?.status_pesanan;
  useEffect(() => {
    if (!token || !isValidOrderId) return;
    if (orderStatus === "COMPLETED" || orderStatus === "CANCELLED") return;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      getBuyerOrderDetail(token, orderId)
        .then((detail) => {
          setOrder(detail);
          setError("");
        })
        .catch(() => {
          // Abaikan error polling latar agar UI tidak terganggu
        });
    }, 5000);
    return () => window.clearInterval(interval);
  }, [token, orderId, isValidOrderId, orderStatus]);

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      showToast("Kode pengambilan berhasil disalin.", "success");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`Kode pengambilan: ${code}`, "info");
    }
  }

  async function confirmCancel() {
    if (!token || !order || order.status_pesanan !== "PENDING") return;
    setBusy(true);
    setError("");
    try {
      await cancelBuyerOrder(token, order.id_pesanan);
      setConfirmCancelOpen(false);
      showToast("Pesanan berhasil dibatalkan dan kuota dikembalikan.", "info");
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Pembatalan gagal.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleBuyerConfirmPayment() {
    if (!token || !order || order.status_pesanan !== "PENDING" || order.metode_bayar !== "QRIS") {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await confirmBuyerQrisPayment(token, order.id_pesanan);
      showToast("Konfirmasi pembayaran terkirim ke panitia.", "success");
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal mengirim konfirmasi pembayaran.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  const statusMeta = order ? STATUS_META[order.status_pesanan] : null;
  const expiryLabel =
    order?.status_pesanan === "PENDING" ? formatExpiry(order.kedaluwarsa_pada, nowMs) : null;

  const progressSteps = order
    ? [
        { key: "dibuat", label: "Dibuat", time: order.waktu_pesan, done: true },
        { key: "dibayar", label: "Dibayar", time: order.dibayar_pada, done: Boolean(order.dibayar_pada) },
        { key: "siap", label: "Siap Ambil", time: order.siap_pada, done: Boolean(order.siap_pada) },
        { key: "selesai", label: "Selesai", time: order.selesai_pada, done: Boolean(order.selesai_pada) },
      ]
    : [];

  return (
    <main className="min-h-screen bg-background pb-28 text-text-primary md:pb-12">
      <BuyerNav active="orders" />
      <div className="mx-auto max-w-3xl px-4 pt-4 md:px-6 md:pt-7">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Kembali ke Pesanan Saya"
              onClick={() => navigate("/?tab=orders")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-brand shadow-sm transition hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-brand"
            >
              <Icon name="arrowLeft" size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-[Poppins] text-base font-semibold">
                Pesanan {isValidOrderId ? `#${orderId}` : ""}
              </h1>
              {order ? (
                <p className="line-clamp-1 text-xs text-text-secondary">{order.nama_organisasi}</p>
              ) : null}
            </div>
          </div>

          <Button
            variant="outline"
            size="md"
            aria-label="Muat ulang detail pesanan"
            title="Muat ulang"
            className="h-11 w-11 px-0"
            onClick={() => void load()}
            disabled={loading}
          >
            <Icon name="refresh" size={16} className={loading ? "animate-spin" : ""} />
          </Button>
        </header>

        {error ? (
          <div
            role="alert"
            className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm"
          >
            <div>
              <span>{error}</span>
              {isValidOrderId ? (
                <button
                  type="button"
                  className="ml-2 font-semibold underline"
                  onClick={() => void load()}
                >
                  Coba lagi
                </button>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Tutup pesan error"
              onClick={() => setError("")}
              className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        ) : null}

        {loading && !order ? (
          <div className="mt-4 space-y-3.5">
            <SkeletonCard />
          </div>
        ) : null}

        {order && statusMeta ? (
          <div className="mt-4 space-y-3.5">
            {/* Status Hero Banner */}
            <section className={`rounded-[20px] border p-4 ${statusMeta.bannerClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={statusMeta.badge}>{statusMeta.label}</Badge>
                {expiryLabel ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Icon name="clock" size={14} />
                    {expiryLabel}
                  </span>
                ) : null}
              </div>
              <p className="mt-2.5 text-sm leading-relaxed">{statusMeta.description}</p>
            </section>

            {order.metode_bayar === "QRIS" && order.status_pesanan === "PENDING" ? (
              <Card padding="md" className="border border-border bg-surface">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-[Poppins] text-base font-semibold text-text-primary">
                      Pembayaran QRIS
                    </h2>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Total: <span className="font-semibold text-text-primary">{money(order.total_bayar)}</span>
                    </p>
                  </div>
                  {order.buyer_konfirmasi_bayar_pada ? (
                    <Badge variant="info">Menunggu Konfirmasi</Badge>
                  ) : (
                    <Badge variant="warning">Belum Bayar</Badge>
                  )}
                </div>

                {order.qris_url ? (
                  <div className="mt-3 flex flex-col items-center gap-2 rounded-[14px] border border-border bg-surface-low p-3">
                    <ProductThumb
                      src={order.qris_url}
                      alt={`QRIS ${order.nama_organisasi}`}
                      size="lg"
                      expandable
                    />
                    <p className="text-[11px] font-medium text-text-muted">
                      Klik gambar QRIS untuk memperbesar &amp; memindai
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl bg-mustard-container px-3 py-2 text-xs text-mustard-text">
                    Gambar QRIS panitia belum tersedia. Hubungi panitia di stand.
                  </p>
                )}

                {order.buyer_konfirmasi_bayar_pada ? (
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-sage px-3 py-2.5 text-xs font-semibold text-sage-text">
                    <Icon name="checkCircle" size={16} />
                    <span>Konfirmasi pembayaran terkirim · Menunggu verifikasi panitia</span>
                  </div>
                ) : (
                  <Button
                    fullWidth
                    size="lg"
                    className="mt-3"
                    disabled={busy}
                    onClick={() => void handleBuyerConfirmPayment()}
                  >
                    {busy ? "Mengirim konfirmasi…" : "Saya Sudah Bayar"}
                  </Button>
                )}
              </Card>
            ) : null}

            {/* Pickup Code Hero Card */}
            <section className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Kode Pengambilan
                  </p>
                  <p className="mt-1 font-mono text-[28px] font-bold leading-9 tracking-[3px] text-brand">
                    {order.kode_pengambilan}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleCopyCode(order.kode_pengambilan)}
                >
                  <Icon name={copied ? "check" : "copy"} size={16} />
                  <span>{copied ? "Tersalin" : "Salin Kode"}</span>
                </Button>
              </div>
              <p className="mt-2 text-xs text-text-secondary">
                Sebutkan atau tunjukkan kode ini kepada panitia di titik pengambilan stand.
              </p>
            </section>

            {/* 4-Step Progress Timeline */}
            <section className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <h2 className="font-[Poppins] text-base font-semibold">Progres pesanan</h2>
              {order.status_pesanan === "CANCELLED" ? (
                <div className="mt-3 rounded-xl bg-terracotta-container p-3.5 text-sm text-terracotta-text">
                  <p className="font-semibold">
                    Dibatalkan pada {formatDateTime(order.dibatalkan_pada)}
                  </p>
                  <p className="mt-1 text-xs">Dibuat pada {formatDateTime(order.waktu_pesan)}</p>
                </div>
              ) : (
                <ol className="mt-3 grid grid-cols-4 gap-1.5">
                  {progressSteps.map((step, idx) => (
                    <li key={step.key} className="flex flex-col items-center text-center">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                          step.done
                            ? "bg-brand text-white"
                            : "border border-border bg-surface-low text-text-secondary"
                        }`}
                      >
                        {step.done ? <Icon name="check" size={14} /> : idx + 1}
                      </span>
                      <span
                        className={`mt-1.5 text-xs font-semibold leading-tight ${
                          step.done ? "text-text-primary" : "text-text-secondary"
                        }`}
                      >
                        {step.label}
                      </span>
                      <span className="mt-1 text-[11px] leading-tight text-text-secondary">
                        {step.time ? formatDateTime(step.time) : "—"}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Stand & Spot Info */}
            <section className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
              <h2 className="font-[Poppins] text-base font-semibold">Lokasi &amp; jadwal stand</h2>
              <div className="mt-3 grid gap-3">
                <div>
                  <p className="text-xs text-text-secondary">Organisasi</p>
                  <p className="text-sm font-semibold text-text-primary">{order.nama_organisasi}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Spot Lokasi</p>
                  <p className="text-sm font-semibold text-text-primary">{order.nama_spot}</p>
                  <p className="text-xs text-text-secondary">{order.patokan_lokasi}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Jadwal Operasional</p>
                  <p className="text-sm font-semibold text-text-primary">
                    {order.tanggal_jualan} · {order.jam_mulai.slice(0, 5)}–{order.jam_selesai.slice(0, 5)} WIB
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Metode Pembayaran</p>
                  <p className="text-sm font-semibold text-text-primary">
                    {order.metode_bayar === "CASH_COD" ? "Cash / COD (Bayar saat ambil)" : "QRIS"}
                  </p>
                </div>
              </div>
            </section>

            {/* Items Breakdown */}
            <section className="overflow-hidden rounded-[20px] border border-border bg-surface shadow-[var(--shadow-card)]">
              <div className="border-b border-border px-4 py-3.5">
                <h2 className="font-[Poppins] text-base font-semibold">Ringkasan pesanan</h2>
              </div>
              <div className="divide-y divide-border">
                {order.items.map((item) => (
                  <div
                    key={item.id_detail}
                    className="flex items-start justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <ProductThumb src={item.foto_url} alt={item.nama_produk} size="sm" expandable />
                      <div>
                        <p className="text-sm font-semibold text-text-primary">
                          {item.jumlah_item}× {item.nama_produk}
                        </p>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {item.nama_varian ?? "Standar"} · {item.metode_pickup ?? "Ambil di stand"}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-text-primary">{money(item.subtotal)}</p>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-border bg-surface-low px-4 py-3.5">
                <span className="text-sm font-semibold text-text-secondary">
                  Total · {order.metode_bayar === "CASH_COD" ? "Cash / COD" : "QRIS"}
                </span>
                <span className="font-[Poppins] text-lg font-bold text-brand">
                  {money(order.total_bayar)}
                </span>
              </div>
            </section>

            {order.status_pesanan === "PENDING" ? (
              <Button
                fullWidth
                size="lg"
                variant="danger"
                className="min-h-12 text-sm"
                onClick={() => setConfirmCancelOpen(true)}
                disabled={busy}
              >
                {busy ? "Membatalkan…" : "Batalkan Pesanan"}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Batalkan pesanan ini?"
        description="Kuota produk akan langsung dikembalikan ke stand dan pesanan tidak bisa dilanjutkan."
        confirmLabel="Ya, batalkan"
        cancelLabel="Kembali"
        variant="danger"
        busy={busy}
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={() => {
          void confirmCancel();
        }}
      />
    </main>
  );
}
