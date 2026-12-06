import { useState } from "react";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import type { AuthUser } from "../../services/authService";
import type { PaymentMethod } from "../../services/buyerService";

export interface CheckoutProductInfo {
  name: string;
  price: number;
  id_sesi_produk: number;
  id_sesi: number;
  nama_organisasi?: string;
  nama_spot?: string;
  patokan_lokasi?: string;
  tanggal_jualan?: string;
  jam_mulai?: string;
  jam_selesai?: string;
  pickup?: { id_pickup: number; metode_pickup: string }[];
  varian?: { id_varian: number; nama_varian: string }[];
}

export interface CheckoutCartItem {
  key: string;
  id_sesi: number;
  id_sesi_produk: number;
  product: CheckoutProductInfo;
  quantity: number;
  id_varian?: number;
  id_pickup?: number;
}

interface CheckoutPageProps {
  items: CheckoutCartItem[];
  user: AuthUser | null;
  qrisUrl?: string | null;
  total: number;
  busy?: boolean;
  error?: string | null;
  onBack: () => void;
  onPay: (method: PaymentMethod, pickupMap: Record<string, number | null>) => void;
}

const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const keyFor = (item: CheckoutCartItem) => item.key;

export default function CheckoutPage({
  items,
  user,
  qrisUrl,
  total,
  busy = false,
  error = null,
  onBack,
  onPay,
}: CheckoutPageProps) {
  const [pickupMap, setPickupMap] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(
      items.map((item) => [
        keyFor(item),
        item.id_pickup ?? item.product.pickup?.[0]?.id_pickup ?? null,
      ]),
    ),
  );
  const qrisAvailable = Boolean(qrisUrl);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    qrisUrl ? "QRIS" : "CASH_COD",
  );
  const effectiveMethod: PaymentMethod =
    !qrisAvailable && paymentMethod === "QRIS" ? "CASH_COD" : paymentMethod;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const pickupMissing = items.some(
    (item) => (item.product.pickup?.length ?? 0) > 0 && pickupMap[keyFor(item)] == null,
  );
  const session = items[0]?.product;

  return (
    <main className="min-h-screen bg-background pb-28 text-text-primary md:pb-12">
      <div className="mx-auto max-w-4xl px-4 pt-4 md:px-6 md:pt-7">
        <header className="flex min-h-11 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            disabled={busy}
            aria-label="Kembali ke detail stand"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-brand shadow-sm transition hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
          >
            <Icon name="arrowLeft" size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="font-[Poppins] text-base font-semibold leading-6">
              Selesaikan pesanan
            </h1>
            {session?.nama_organisasi ? (
              <p className="truncate text-xs text-text-secondary">
                {session.nama_organisasi}
                {session.nama_spot ? ` · ${session.nama_spot}` : ""}
              </p>
            ) : null}
          </div>
        </header>

        <nav
          aria-label="Tahap checkout"
          className="mt-4 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-text-secondary"
        >
          <button
            type="button"
            onClick={onBack}
            disabled={busy}
            className="min-h-11 rounded-full px-2.5 py-1 hover:bg-surface-low hover:text-brand"
          >
            01 Detail Stand
          </button>
          <Icon name="arrowRight" size={14} />
          <span className="rounded-full bg-brand-container px-2.5 py-0.5 text-brand">
            02 Checkout
          </span>
          <Icon name="arrowRight" size={14} />
          <span>03 Bayar &amp; Ambil</span>
        </nav>

        {error ? (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm"
          >
            {error}
          </div>
        ) : null}

        <div className="mt-4 grid gap-4 md:grid-cols-12 md:items-start">
          <div className="space-y-3.5 md:col-span-7">
            <section className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <h2 className="font-[Poppins] text-base font-semibold">Data pemesan</h2>
          <p className="mt-2 text-sm font-medium text-text-primary">
            {user?.nama ?? "Nama tidak tersedia"} · {user?.nim ?? "NIM tidak tersedia"}
          </p>
          <p className="mt-1 text-xs text-text-secondary">
            {user?.email ?? "Email tidak tersedia"}
          </p>
        </section>

        <section className="mt-3.5 rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <h2 className="font-[Poppins] text-base font-semibold">Lokasi &amp; jadwal pengambilan</h2>
          <div className="mt-2.5 rounded-xl bg-surface-low p-3.5 text-sm">
            <p className="font-semibold text-text-primary">
              {session?.nama_spot ?? "Lokasi pickup tidak tersedia"}
            </p>
            {session?.patokan_lokasi ? (
              <p className="mt-0.5 text-xs text-text-secondary">{session.patokan_lokasi}</p>
            ) : null}
            <p className="mt-2 text-xs font-semibold text-brand">
              {session?.tanggal_jualan ?? "Hari ini"} ·{" "}
              {session?.jam_mulai?.slice(0, 5) ?? "—"}–{session?.jam_selesai?.slice(0, 5) ?? "—"} WIB
            </p>
          </div>

          <h3 className="mt-4 text-sm font-semibold text-text-primary">
            Item pesanan &amp; metode pickup
          </h3>
          <div className="mt-2.5 space-y-2.5">
            {items.map((item) => {
              const variantName = item.product.varian?.find(
                (v) => v.id_varian === item.id_varian,
              )?.nama_varian;
              return (
                <div
                  key={keyFor(item)}
                  className="rounded-xl border border-border/80 bg-background p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {item.product.name}
                        {variantName ? ` (${variantName})` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {item.quantity} × {rupiah(item.product.price)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-text-primary">
                      {rupiah(item.product.price * item.quantity)}
                    </p>
                  </div>

                  {item.product.pickup?.length ? (
                    <label className="mt-3 block">
                      <span className="mb-1.5 block text-xs font-medium text-text-secondary">
                        Metode ambil
                      </span>
                      <select
                        value={pickupMap[keyFor(item)] ?? ""}
                        disabled={busy}
                        onChange={(e) =>
                          setPickupMap((prev) => ({
                            ...prev,
                            [keyFor(item)]: e.target.value ? Number(e.target.value) : null,
                          }))
                        }
                        className="min-h-12 w-full rounded-[12px] border border-border bg-surface px-3 text-sm font-medium text-text-primary outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
                      >
                        <option value="">Pilih metode pickup</option>
                        {item.product.pickup.map((option) => (
                          <option key={option.id_pickup} value={option.id_pickup}>
                            {option.metode_pickup}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <p className="mt-2 text-xs text-text-secondary">
                      Pengambilan langsung di lokasi stand.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
          <h2 className="font-[Poppins] text-base font-semibold">Metode pembayaran</h2>
          <div className="mt-3 space-y-2.5">
            <button
              type="button"
              disabled={busy || !qrisAvailable}
              onClick={() => setPaymentMethod("QRIS")}
              aria-pressed={effectiveMethod === "QRIS"}
              className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-[14px] border px-3.5 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-brand ${
                !qrisAvailable
                  ? "cursor-not-allowed border-border bg-surface-low text-text-muted opacity-60"
                  : effectiveMethod === "QRIS"
                    ? "border-brand bg-brand-container/60 text-brand"
                    : "border-border bg-background text-text-secondary hover:bg-surface-low"
              }`}
            >
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  QRIS · Pembayaran non-tunai
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {qrisAvailable
                    ? "Scan QRIS panitia lalu klik Saya Sudah Bayar di halaman pesanan"
                    : "QRIS belum diunggah panitia — hanya Cash / COD yang tersedia"}
                </p>
              </div>
              {effectiveMethod === "QRIS" ? <Icon name="checkCircle" size={20} /> : null}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setPaymentMethod("CASH_COD")}
              aria-pressed={effectiveMethod === "CASH_COD"}
              className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-[14px] border px-3.5 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-brand ${
                effectiveMethod === "CASH_COD"
                  ? "border-brand bg-brand-container/60 text-brand"
                  : "border-border bg-background text-text-secondary hover:bg-surface-low"
              }`}
            >
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Cash / COD · Bayar saat ambil
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Siapkan uang pas di titik pengambilan stand
                </p>
              </div>
              {effectiveMethod === "CASH_COD" ? <Icon name="checkCircle" size={20} /> : null}
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-[14px] bg-mustard-container p-3.5 text-xs leading-relaxed text-mustard-text">
            <Icon name="clock" size={16} className="mt-0.5 shrink-0" />
            <p>
              Pesanan berstatus <strong>PENDING</strong> yang belum dibayar dalam 15 menit akan
              dibatalkan otomatis dan kuota dikembalikan ke stand.
            </p>
          </div>
        </section>
          </div>

        <section className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)] md:sticky md:top-6 md:col-span-5">
          <h2 className="font-[Poppins] text-base font-semibold">Rincian pembayaran</h2>
          <div className="mt-3 space-y-2">
            {items.map((item) => (
              <div
                key={keyFor(item)}
                className="flex justify-between gap-3 text-sm text-text-secondary"
              >
                <span>
                  {item.product.name} × {item.quantity}
                </span>
                <span className="font-semibold text-text-primary">
                  {rupiah(item.product.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between text-sm text-text-secondary">
            <span>Subtotal</span>
            <span>{rupiah(subtotal)}</span>
          </div>
          <div className="mt-2 flex justify-between text-sm text-text-secondary">
            <span>Biaya layanan</span>
            <span className="font-semibold text-sage-text">Rp 0</span>
          </div>
          <hr className="my-3 border-border" />
          <div className="flex items-center justify-between">
            <span className="font-[Poppins] text-base font-semibold text-text-primary">
              Total pembayaran
            </span>
            <span className="font-[Poppins] text-lg font-bold text-brand">{rupiah(total)}</span>
          </div>
          <Button
            fullWidth
            size="lg"
            className="mt-4 hidden min-h-12 text-sm md:inline-flex"
            disabled={!items.length || pickupMissing || busy}
            onClick={() => onPay(effectiveMethod, pickupMap)}
          >
            {busy ? "Memproses pesanan…" : `Pesan Sekarang · ${rupiah(total)}`}
          </Button>
        </section>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-[var(--z-modal)] border-t border-border bg-surface/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <Button
          fullWidth
          size="lg"
          className="min-h-12 text-sm"
          disabled={!items.length || pickupMissing || busy}
          onClick={() => onPay(effectiveMethod, pickupMap)}
        >
          {busy ? "Memproses pesanan…" : `Pesan Sekarang · ${rupiah(total)}`}
        </Button>
      </div>
    </main>
  );
}
