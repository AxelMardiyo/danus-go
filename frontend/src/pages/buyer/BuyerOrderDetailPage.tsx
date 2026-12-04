import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { useAuth } from "../../contexts/AuthContext";
import { cancelBuyerOrder, getBuyerOrderDetail, type BuyerOrderDetail } from "../../services/buyerService";

const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
const labels: Record<BuyerOrderDetail["status_pesanan"], string> = { PENDING: "Menunggu pembayaran", PAID: "Sudah dibayar", READY_TO_PICKUP: "Siap diambil", COMPLETED: "Selesai", CANCELLED: "Dibatalkan" };

export default function BuyerOrderDetailPage() {
  const { token } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const orderId = Number(id);
  const [order, setOrder] = useState<BuyerOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!token || !Number.isInteger(orderId) || orderId <= 0) { setError("ID pesanan tidak valid."); setLoading(false); return; }
    setLoading(true); setError("");
    try { setOrder(await getBuyerOrderDetail(token, orderId)); }
    catch (e) { setError(e instanceof Error ? e.message : "Gagal memuat detail pesanan."); }
    finally { setLoading(false); }
  }, [token, orderId]);

  useEffect(() => { void load(); }, [load]);

  async function cancel() {
    if (!token || !order || order.status_pesanan !== "PENDING") return;
    if (!confirm("Batalkan pesanan ini? Kuota akan dikembalikan oleh sistem.")) return;
    setBusy(true); setError("");
    try { await cancelBuyerOrder(token, order.id_pesanan); setNotice("Pesanan berhasil dibatalkan."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Pembatalan gagal."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-background px-4 py-6 text-text-primary"><div className="mx-auto max-w-3xl"><div className="flex items-center justify-between gap-3"><Button variant="secondary" onClick={() => navigate("/")}>← Kembali ke Radar</Button><Button variant="secondary" onClick={() => void load()} disabled={loading}>{loading ? "Memuat…" : "Refresh"}</Button></div><h1 className="mt-6 font-[Poppins] text-2xl font-semibold">Detail Pesanan {Number.isInteger(orderId) ? `#${orderId}` : ""}</h1>
    {notice && <div role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</div>}{error && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}<button className="ml-3 underline" onClick={() => void load()}>Coba lagi</button></div>}
    {loading && <Card className="mt-5"><p className="text-sm text-text-muted">Memuat detail pesanan…</p></Card>}
    {!loading && order && <div className="mt-5 space-y-4"><Card><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-text-muted">Kode pengambilan</p><p className="mt-1 font-mono text-3xl font-bold tracking-[0.2em]">{order.kode_pengambilan}</p></div><Badge variant={order.status_pesanan === "COMPLETED" ? "success" : order.status_pesanan === "CANCELLED" ? "danger" : "warning"}>{labels[order.status_pesanan]}</Badge></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-text-muted">Organisasi</p><p className="font-semibold">{order.nama_organisasi}</p></div><div><p className="text-xs text-text-muted">Spot</p><p className="font-semibold">{order.nama_spot}</p><p className="text-xs text-text-muted">{order.patokan_lokasi}</p></div><div><p className="text-xs text-text-muted">Tanggal jualan</p><p className="font-semibold">{order.tanggal_jualan} · {order.jam_mulai.slice(0,5)}–{order.jam_selesai.slice(0,5)} WIB</p></div><div><p className="text-xs text-text-muted">Metode pembayaran</p><p className="font-semibold">{order.metode_bayar}</p></div></div></Card>
      <Card padding="none"><div className="border-b border-border px-5 py-4"><h2 className="font-[Poppins] font-semibold">Item pesanan</h2></div><div className="divide-y divide-border">{order.items.map(item => <div key={item.id_detail} className="flex flex-wrap justify-between gap-3 px-5 py-4"><div><p className="font-semibold">{item.nama_produk}</p><p className="text-xs text-text-muted">{item.nama_varian ?? "Tanpa varian"} · {item.metode_pickup ?? "Pickup"} · {item.jumlah_item} item</p></div><p className="font-semibold">{money(item.subtotal)}</p></div>)}</div><div className="flex justify-between border-t border-border px-5 py-4 text-lg font-bold"><span>Total bayar</span><span>{money(order.total_bayar)}</span></div></Card>
      <Card><h2 className="font-[Poppins] font-semibold">Riwayat status</h2><div className="mt-3 space-y-2 text-sm"><p>Dipesan: {order.waktu_pesan}</p>{order.dibayar_pada && <p>Dibayar: {order.dibayar_pada}</p>}{order.siap_pada && <p>Siap diambil: {order.siap_pada}</p>}{order.selesai_pada && <p>Selesai: {order.selesai_pada}</p>}{order.dibatalkan_pada && <p>Dibatalkan: {order.dibatalkan_pada}</p>}{order.kedaluwarsa_pada && order.status_pesanan === "PENDING" && <p className="text-text-muted">Batas pembayaran: {order.kedaluwarsa_pada}</p>}</div></Card>
      {order.status_pesanan === "PENDING" && <Button variant="danger" onClick={() => void cancel()} disabled={busy}>{busy ? "Membatalkan…" : "Batalkan pesanan"}</Button>}
    </div>}
  </div></main>;
}
