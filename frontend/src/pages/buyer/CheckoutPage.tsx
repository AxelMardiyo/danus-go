import { useState } from "react";
import Button from "../../components/ui/Button";

type CheckoutProduct = {
  name: string;
  detail: string;
  price: number;
  icon: string;
  tone?: string;
};

type CheckoutPageProps = {
  selected: CheckoutProduct;
  quantity: number;
  total: number;
  onBack: () => void;
  onPay: () => void;
};

const rupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

function DeviceStatusBar() {
  return (
    <div aria-hidden="true" className="mx-auto flex h-7 max-w-[390px] items-center justify-between px-5 text-[10px] font-semibold tracking-wide text-[#1C2B27]">
      <span>9:41</span>
      <span className="flex items-center gap-1.5">
        <span>●●●</span>
        <span>◖</span>
        <span>▰</span>
      </span>
    </div>
  );
}

export default function CheckoutPage({ selected, quantity, total, onBack, onPay }: CheckoutPageProps) {
  const [pickupTime, setPickupTime] = useState("12.00–12.30");
  const [paymentMethod, setPaymentMethod] = useState("QRIS · Semua e-wallet");

  return (
    <main className="min-h-screen bg-[#FAF7F2] pb-28 text-[#1C2B27]">
      <DeviceStatusBar />

      <div className="mx-auto max-w-[390px] px-5 pt-3">
        <header className="flex h-11 items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Kembali ke keranjang" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-lg shadow-sm">
            ←
          </button>
          <h1 className="font-[Poppins] text-sm font-semibold">Selesaikan pesanan</h1>
        </header>

        <div className="mt-5 flex items-center gap-1.5 text-[9px] font-semibold text-[#52625D]">
          <span className="text-[#1C2B27]">01 Keranjang</span>
          <span>→</span>
          <span className="rounded-full bg-[#D5E6E0] px-2 py-1 text-[#1C2B27]">02 Bayar</span>
          <span>→</span>
          <span>03 Ambil</span>
        </div>

        <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
          <h2 className="font-[Poppins] text-sm font-semibold">Data pemesan</h2>
          <p className="mt-2 text-xs font-medium">Nadia Putri · 23081010042</p>
          <p className="mt-2 text-[10px] text-[#52625D]">nadia@student.upnjatim.ac.id</p>
        </section>

        <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
          <h2 className="font-[Poppins] text-sm font-semibold">Waktu pengambilan</h2>
          <p className="mt-2 text-xs text-[#52625D]">Hari ini, Kamis 26 November</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {["12.00–12.30", "12.30–13.00"].map((time) => (
              <button
                type="button"
                key={time}
                onClick={() => setPickupTime(time)}
                className={`min-h-9 rounded-xl px-2 text-[11px] font-semibold transition ${pickupTime === time ? "bg-[#D5E6E0] text-[#1C2B27]" : "bg-[#FAF7F2] text-[#1C2B27]"}`}
              >
                {time}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-[#52625D]">📍 Selasar GKB · BEM Fasilkom</p>
        </section>

        <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
          <h2 className="font-[Poppins] text-sm font-semibold">Metode pembayaran</h2>
          <button
            type="button"
            onClick={() => setPaymentMethod("QRIS · Semua e-wallet")}
            className={`mt-3 flex min-h-9 w-full items-center justify-center rounded-xl px-3 text-[11px] font-semibold ${paymentMethod === "QRIS · Semua e-wallet" ? "bg-[#D5E6E0]" : "bg-[#FAF7F2]"}`}
          >
            ◉ &nbsp; QRIS · Semua e-wallet
          </button>
          <p className="mt-3 text-[10px] leading-[15px] text-[#52625D]">Pembayaran aman. Kode ambil terbit setelah pembayaran dikonfirmasi.</p>
        </section>

        <section className="mt-3 rounded-[20px] border border-[#E5E2DD] bg-white p-4">
          <div className="flex justify-between gap-3 text-xs text-[#52625D]">
            <span>
              {selected.name} × {quantity}
            </span>
            <span className="font-medium text-[#1C2B27]">{rupiah(selected.price * quantity)}</span>
          </div>
          <div className="mt-3 flex justify-between gap-3 text-xs text-[#52625D]">
            <span>Biaya layanan</span>
            <span className="font-medium text-[#1C2B27]">Rp1.000</span>
          </div>
          <hr className="my-3 border-[#E5E2DD]" />
          <div className="flex justify-between gap-3 text-xs font-semibold">
            <span className="text-[#52625D]">Total pembayaran</span>
            <span>{rupiah(total)}</span>
          </div>
        </section>
      </div>

      <div className="fixed bottom-0 left-1/2 z-50 w-full max-w-[390px] -translate-x-1/2 border-t border-[#E5E2DD]/70 bg-[#FAF7F2] px-5 py-4">
        <Button fullWidth className="min-h-11" onClick={onPay}>
          Bayar {rupiah(total)}
        </Button>
      </div>
    </main>
  );
}
