import { useCallback, useEffect, useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { useAuth } from "../../contexts/AuthContext";
import { approveSellerApplication, getSellerApplications, rejectSellerApplication, type SellerApplication } from "../../services/adminService";

const statusLabel: Record<SellerApplication["status"], string> = { PENDING: "Menunggu", APPROVED: "Disetujui", REJECTED: "Ditolak" };

export default function AdminApplicationsPage() {
  const { token } = useAuth();
  const [status, setStatus] = useState<SellerApplication["status"]>("PENDING");
  const [rows, setRows] = useState<SellerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<SellerApplication | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError("");
    try { const result = await getSellerApplications(token, status, 1, 50); setRows(result.data); }
    catch (e) { setError(e instanceof Error ? e.message : "Gagal memuat antrean pengajuan."); }
    finally { setLoading(false); }
  }, [token, status]);

  useEffect(() => { void load(); }, [load]);

  async function approve() {
    if (!token || !selected) return;
    setBusy(true); setError("");
    try { await approveSellerApplication(token, selected.id_pengajuan); setNotice(`Pengajuan ${selected.nama_organisasi} disetujui.`); setSelected(null); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Persetujuan gagal."); }
    finally { setBusy(false); }
  }

  async function reject() {
    if (!token || !selected) return;
    const note = rejectNote.trim();
    if (!note) { setError("Catatan Admin wajib diisi untuk menolak pengajuan."); return; }
    setBusy(true); setError("");
    try { await rejectSellerApplication(token, selected.id_pengajuan, note); setNotice(`Pengajuan ${selected.nama_organisasi} ditolak.`); setSelected(null); setRejectNote(""); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Penolakan gagal."); }
    finally { setBusy(false); }
  }

  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-[Poppins] text-2xl font-semibold">Antrean pengajuan seller</h1><p className="mt-2 text-sm text-text-muted">Tinjau identitas mahasiswa, organisasi, alasan, dan bukti sebelum memberi keputusan (FR-D01).</p></div><Button variant="secondary" onClick={() => void load()} disabled={loading}>{loading ? "Memuat…" : "Refresh"}</Button></div>
    <div className="flex flex-wrap gap-2">{(["PENDING", "APPROVED", "REJECTED"] as const).map(value => <button key={value} onClick={() => setStatus(value)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${status === value ? "bg-brand text-white" : "border border-border bg-surface text-text-secondary"}`}>{statusLabel[value]}</button>)}</div>
    {notice && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}<button className="ml-3 underline" onClick={() => void load()}>Coba lagi</button></div>}
    <Card padding="none"><div className="overflow-x-auto"><table className="min-w-[900px] w-full text-left text-sm"><thead className="bg-surface-low text-xs text-text-muted"><tr>{["Mahasiswa", "Program studi", "Organisasi", "Alasan", "Bukti", "Status", "Aksi"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody>
      {loading && <tr><td colSpan={7} className="px-4 py-10 text-center text-text-muted">Memuat antrean…</td></tr>}
      {!loading && rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-text-muted">Tidak ada pengajuan berstatus {statusLabel[status].toLowerCase()}.</td></tr>}
      {!loading && rows.map(row => <tr key={row.id_pengajuan} className="border-t border-border"><td className="px-4 py-3"><div className="font-semibold">{row.nama}</div><div className="text-xs text-text-muted">NIM {row.nim}</div></td><td className="px-4 py-3">{row.nama_prodi}</td><td className="px-4 py-3">{row.nama_organisasi}</td><td className="max-w-[240px] px-4 py-3">{row.alasan}</td><td className="px-4 py-3">{row.bukti_url ? <a href={row.bukti_url} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">Lihat bukti</a> : <span className="text-text-muted">Tidak tersedia</span>}</td><td className="px-4 py-3"><Badge variant={row.status === "APPROVED" ? "success" : row.status === "REJECTED" ? "danger" : "warning"}>{row.status}</Badge>{row.catatan_admin && <p className="mt-1 max-w-40 text-xs text-text-muted">{row.catatan_admin}</p>}</td><td className="px-4 py-3">{row.status === "PENDING" ? <Button size="sm" onClick={() => { setSelected(row); setRejectNote(""); setError(""); }}>Tinjau</Button> : <span className="text-xs text-text-muted">Selesai</span>}</td></tr>)}
    </tbody></table></div></Card>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><Card className="w-full max-w-xl" padding="lg"><div className="flex justify-between gap-3"><div><h2 className="font-[Poppins] text-xl font-semibold">Tinjau pengajuan</h2><p className="mt-1 text-sm text-text-muted">{selected.nama} · {selected.nim}</p></div><button aria-label="Tutup" onClick={() => setSelected(null)} className="text-xl">×</button></div><div className="mt-5 space-y-3 text-sm"><p><strong>Program studi:</strong> {selected.nama_prodi}</p><p><strong>Organisasi:</strong> {selected.nama_organisasi}</p><p><strong>Alasan:</strong> {selected.alasan}</p>{selected.bukti_url && <p><strong>Bukti:</strong> <a href={selected.bukti_url} target="_blank" rel="noreferrer" className="text-brand underline">Buka dokumen bukti</a></p>}</div><label className="mt-5 block text-sm font-semibold">Catatan Admin (wajib jika ditolak)<textarea value={rejectNote} onChange={e => setRejectNote(e.target.value)} rows={3} placeholder="Jelaskan alasan penolakan…" className="mt-2 w-full rounded-xl border border-border bg-surface p-3 text-sm font-normal" /></label><div className="mt-5 flex flex-wrap justify-end gap-3"><Button variant="secondary" onClick={() => setSelected(null)} disabled={busy}>Kembali</Button><Button variant="danger" onClick={() => void reject()} disabled={busy || !rejectNote.trim()}>{busy ? "Memproses…" : "Tolak"}</Button><Button onClick={() => void approve()} disabled={busy}>{busy ? "Memproses…" : "Setujui"}</Button></div></Card></div>}
  </section>;
}
