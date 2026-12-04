import { useState } from "react";
import Button from "../../components/ui/Button";
import type { AuthUser } from "../../services/authService";

type Product = {
  name: string; detail: string; price: number; icon: string; tone?: string;
  id_sesi_produk?: number; id_sesi?: number; nama_spot?: string; patokan_lokasi?: string;
  tanggal_jualan?: string; jam_mulai?: string; jam_selesai?: string;
  pickup?: { id_pickup: number; metode_pickup: string }[];
  varian?: { id_varian: number; nama_varian: string }[];
};
type CartItem = { product: Product; quantity: number; id_varian?: number; id_pickup?: number };
type CheckoutPageProps = { items: CartItem[]; user: AuthUser | null; total: number; onBack: () => void; onPay: (method: "QRIS" | "CASH_COD", pickupMap: Record<string, number | null>) => void };
const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
const keyFor = (item: CartItem) => `${item.product.id_sesi_produk}-${item.id_varian ?? ""}`;
function DeviceStatusBar() { return <div aria-hidden="true" className="mx-auto flex h-7 max-w-[390px] items-center justify-between px-5 text-[10px] font-semibold text-[#1C2B27]"><span>9:41</span><span>●●● ◖ ▰</span></div>; }

export default function CheckoutPage({ items, user, total, onBack, onPay }: CheckoutPageProps) {
  const [pickupMap, setPickupMap] = useState<Record<string, number | null>>(() => Object.fromEntries(items.map((item) => [keyFor(item), item.id_pickup ?? item.product.pickup?.[0]?.id_pickup ?? null])));
  const [paymentMethod, setPaymentMethod] = useState<"QRIS" | "CASH_COD">("QRIS");
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const pickupMissing = items.some((item) => (item.product.pickup?.length ?? 0) > 0 && pickupMap[keyFor(item)] == null);
  const session = items[0]?.product;
  return <main className="min-h-screen bg-[#FAF7F2] pb-28 text-[#1C2B27]"><DeviceStatusBar/><div className="mx-auto max-w-[390px] px-5 pt-3">
    <header className="flex h-11 items-center gap-3"><button type="button" onClick={onBack} aria-label="Kembali ke keranjang" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm">←</button><h1 className="font-[Poppins] text-sm font-semibold">Selesaikan pesanan</h1></header>
    <div className="mt-5 flex items-center gap-1.5 text-[9px] font-semibold text-[#52625D]"><span>01 Keranjang</span><span>→</span><span className="rounded-full bg-[#D5E6E0] px-2 py-1 text-[#1C2B27]">02 Bayar</span><span>→</span><span>03 Ambil</span></div>
    <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4"><h2 className="font-[Poppins] text-sm font-semibold">Data pemesan</h2><p className="mt-2 text-xs font-medium">{user?.nama ?? "Nama tidak tersedia"} · {user?.nim ?? "NIM tidak tersedia"}</p><p className="mt-2 text-[10px] text-[#52625D]">{user?.email ?? "Email tidak tersedia"}</p></section>
    <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4"><h2 className="font-[Poppins] text-sm font-semibold">Waktu dan lokasi pengambilan</h2><p className="mt-2 text-xs text-[#52625D]">{session?.tanggal_jualan ?? "Tanggal sesi tidak tersedia"}</p><p className="mt-1 text-xs text-[#52625D]">{session?.jam_mulai?.slice(0,5) ?? "—"}–{session?.jam_selesai?.slice(0,5) ?? "—"}</p><p className="mt-3 text-[10px] text-[#52625D]">📍 {session?.nama_spot ?? "Lokasi pickup tidak tersedia"}{session?.patokan_lokasi ? ` · ${session.patokan_lokasi}` : ""}</p>
      <h3 className="mt-4 text-xs font-semibold">Metode pickup per item</h3>{items.map((item) => <div key={keyFor(item)} className="mt-3 rounded-xl bg-[#FAF7F2] p-3"><p className="text-xs font-semibold">{item.product.name}{item.product.varian?.find((v) => v.id_varian === item.id_varian) ? ` — ${item.product.varian?.find((v) => v.id_varian === item.id_varian)?.nama_varian}` : ""}</p>{item.product.pickup?.length ? <select value={pickupMap[keyFor(item)] ?? ""} onChange={(e) => setPickupMap((prev) => ({ ...prev, [keyFor(item)]: e.target.value ? Number(e.target.value) : null }))} className="mt-2 min-h-10 w-full rounded-lg border border-[#E5E2DD] bg-white px-3 text-xs"><option value="">Pilih metode pickup</option>{item.product.pickup.map((option) => <option key={option.id_pickup} value={option.id_pickup}>{option.metode_pickup}</option>)}</select> : <p className="mt-2 text-[10px] text-[#52625D]">Metode pickup tidak disediakan pada produk.</p>}</div>)}</section>
    <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4"><h2 className="font-[Poppins] text-sm font-semibold">Metode pembayaran</h2><button type="button" onClick={() => setPaymentMethod("QRIS")} aria-pressed={paymentMethod === "QRIS"} className={`mt-3 min-h-9 w-full rounded-xl px-3 text-[11px] font-semibold ${paymentMethod === "QRIS" ? "bg-[#D5E6E0]" : "bg-[#FAF7F2]"}`}>◉ QRIS · Simulasi pembayaran</button><button type="button" onClick={() => setPaymentMethod("CASH_COD")} aria-pressed={paymentMethod === "CASH_COD"} className={`mt-2 min-h-9 w-full rounded-xl px-3 text-[11px] font-semibold ${paymentMethod === "CASH_COD" ? "bg-[#D5E6E0]" : "bg-[#FAF7F2]"}`}>◉ Tunai saat pickup (CASH_COD)</button><p className="mt-3 text-[10px] leading-[15px] text-[#52625D]">QRIS disimulasikan; Seller mengonfirmasi pembayaran manual.</p></section>
    <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4"><h2 className="font-[Poppins] text-sm font-semibold">Ringkasan</h2>{items.map((item) => <div key={keyFor(item)} className="mt-3 flex justify-between gap-3 text-xs text-[#52625D]"><span>{item.product.name} × {item.quantity}</span><span className="font-medium text-[#1C2B27]">{rupiah(item.product.price * item.quantity)}</span></div>)}<div className="mt-3 flex justify-between text-xs text-[#52625D]"><span>Subtotal</span><span>{rupiah(subtotal)}</span></div><div className="mt-2 flex justify-between text-xs text-[#52625D]"><span>Biaya layanan</span><span>Rp1.000</span></div><hr className="my-3 border-[#E5E2DD]"/><div className="flex justify-between text-xs font-semibold"><span>Total pembayaran</span><span>{rupiah(total)}</span></div></section>
  </div><div className="fixed bottom-0 left-1/2 z-50 w-full max-w-[390px] -translate-x-1/2 border-t border-[#E5E2DD]/70 bg-[#FAF7F2] px-5 py-4"><Button fullWidth className="min-h-11" disabled={!items.length || pickupMissing} onClick={() => onPay(paymentMethod, pickupMap)}>Buat pesanan · {rupiah(total)}</Button></div></main>;
}
