import { useCallback, useEffect, useRef, useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import ExportButtons from "../../components/ui/ExportButtons";
import Icon from "../../components/ui/Icon";
import PaginationBar from "../../components/ui/PaginationBar";
import { SkeletonTableRows } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toastContext";
import { useAuth } from "../../contexts/AuthContext";
import { exportToCsv, exportToXlsx } from "../../utils/exportData";
import {
  approveSellerApplication,
  getSellerApplications,
  rejectSellerApplication,
  type SellerApplication,
} from "../../services/adminService";

const statusLabel: Record<SellerApplication["status"], string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

function formatSubmittedAt(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date);
}

export default function AdminApplicationsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [status, setStatus] = useState<SellerApplication["status"]>("PENDING");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState({ dari: "", sampai: "" });
  const [appliedDateRange, setAppliedDateRange] = useState({ dari: "", sampai: "" });
  const [rows, setRows] = useState<SellerApplication[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<SellerApplication | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [modalError, setModalError] = useState("");
  const [busy, setBusy] = useState(false);
  const pausePollingRef = useRef(false);

  useEffect(() => {
    pausePollingRef.current = selected !== null || busy;
  }, [selected, busy]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const result = await getSellerApplications(token, status, page, 20, searchQuery, appliedDateRange);
      setRows(result.data);
      setTotal(result.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat antrean pengajuan.");
    } finally {
      setLoading(false);
    }
  }, [token, status, page, searchQuery, appliedDateRange]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    getSellerApplications(token, status, page, 20, searchQuery, appliedDateRange)
      .then((result) => {
        if (!active) return;
        setRows(result.data);
        setTotal(result.total);
        setError("");
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!active) return;
        setError(e.message || "Gagal memuat antrean pengajuan.");
        setLoading(false);
      });
    const interval = window.setInterval(() => {
      if (document.hidden || pausePollingRef.current) return;
      getSellerApplications(token, status, page, 20, searchQuery, appliedDateRange)
        .then((result) => {
          if (!active) return;
          setRows(result.data);
          setTotal(result.total);
          setError("");
        })
        .catch(() => {
          // Abaikan error polling latar
        });
    }, 10000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token, status, page, searchQuery, appliedDateRange]);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        setSelected(null);
        setModalError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, busy]);

  async function approve() {
    if (!token || !selected) return;
    setBusy(true);
    setModalError("");
    try {
      await approveSellerApplication(token, selected.id_pengajuan);
      showToast(`Pengajuan ${selected.nama_organisasi} disetujui.`, "success");
      setSelected(null);
      await load();
    } catch (e) {
      setModalError(e instanceof Error ? e.message : "Persetujuan gagal.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!token || !selected) return;
    const note = rejectNote.trim();
    if (!note) {
      setModalError("Catatan Admin wajib diisi untuk menolak pengajuan.");
      return;
    }
    setBusy(true);
    setModalError("");
    try {
      await rejectSellerApplication(token, selected.id_pengajuan, note);
      showToast(`Pengajuan ${selected.nama_organisasi} ditolak.`, "info");
      setSelected(null);
      setRejectNote("");
      await load();
    } catch (e) {
      setModalError(e instanceof Error ? e.message : "Penolakan gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[Poppins] text-2xl font-semibold">Antrean pengajuan seller</h1>
          <p className="mt-2 text-sm text-text-muted">
            Tinjau identitas mahasiswa, organisasi, alasan, dan bukti sebelum memberi keputusan
            (FR-D01).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ExportButtons
            size="sm"
            disabled={loading || rows.filter((r) => {
              const q = searchQuery.trim().toLowerCase();
              return !q || r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q) || r.nama_organisasi.toLowerCase().includes(q) || r.nama_prodi.toLowerCase().includes(q);
            }).length === 0}
            onExportCsv={() => {
              const q = searchQuery.trim().toLowerCase();
              const filtered = rows.filter((r) => !q || r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q) || r.nama_organisasi.toLowerCase().includes(q) || r.nama_prodi.toLowerCase().includes(q));
              const headers = ["ID Pengajuan", "Nama Mahasiswa", "NIM", "Program Studi", "Organisasi", "Diajukan pada", "Alasan", "Bukti URL", "Status", "Catatan Admin"];
              const exportRows = filtered.map((r) => [r.id_pengajuan, r.nama, r.nim, r.nama_prodi, r.nama_organisasi, r.diajukan_pada ?? "", r.alasan, r.bukti_url ?? "", r.status, r.catatan_admin ?? ""]);
              exportToCsv(`pengajuan-seller-${status.toLowerCase()}`, headers, exportRows);
            }}
            onExportXlsx={() => {
              const q = searchQuery.trim().toLowerCase();
              const filtered = rows.filter((r) => !q || r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q) || r.nama_organisasi.toLowerCase().includes(q) || r.nama_prodi.toLowerCase().includes(q));
              const headers = ["ID Pengajuan", "Nama Mahasiswa", "NIM", "Program Studi", "Organisasi", "Diajukan pada", "Alasan", "Bukti URL", "Status", "Catatan Admin"];
              const exportRows = filtered.map((r) => [r.id_pengajuan, r.nama, r.nim, r.nama_prodi, r.nama_organisasi, r.diajukan_pada ?? "", r.alasan, r.bukti_url ?? "", r.status, r.catatan_admin ?? ""]);
              exportToXlsx(`pengajuan-seller-${status.toLowerCase()}`, [{ name: `Pengajuan ${status}`, headers, rows: exportRows }]);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            aria-label="Muat ulang pengajuan"
            title="Muat ulang"
            className="w-9 px-0"
            onClick={() => void load()}
            disabled={loading}
          >
            <Icon name="refresh" size={15} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(["PENDING", "APPROVED", "REJECTED"] as const).map((value) => (
            <button
              type="button"
              key={value}
              onClick={() => {
                if (value === status) return;
                setLoading(true);
                setStatus(value);
                setPage(1);
              }}
              className={`h-9 rounded-[10px] px-3.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-brand ${
                status === value
                  ? "bg-brand text-white"
                  : "border border-border bg-surface text-text-secondary hover:bg-surface-low"
              }`}
            >
              {statusLabel[value]}
            </button>
          ))}
        </div>
        <input
          value={searchQuery}
          onChange={(e) => {
            setLoading(true);
            setSearchQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Cari nama, NIM, prodi, atau organisasi…"
          className="h-9 min-w-[220px] flex-1 sm:max-w-xs rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
        />
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-semibold text-text-secondary">
          Diajukan dari
          <input type="date" value={dateRange.dari} onChange={(e) => setDateRange((range) => ({ ...range, dari: e.target.value }))} className="mt-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
        </label>
        <label className="text-xs font-semibold text-text-secondary">
          Sampai
          <input type="date" value={dateRange.sampai} onChange={(e) => setDateRange((range) => ({ ...range, sampai: e.target.value }))} className="mt-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
        </label>
        <Button size="sm" onClick={() => {
          if (dateRange.dari && dateRange.sampai && dateRange.dari > dateRange.sampai) {
            setError("Tanggal dari tidak boleh melewati tanggal sampai.");
            return;
          }
          setError("");
          setLoading(true);
          setPage(1);
          setAppliedDateRange({ ...dateRange });
        }}>
          Terapkan tanggal
        </Button>
        <Button size="sm" variant="outline" disabled={!dateRange.dari && !dateRange.sampai} onClick={() => {
          setLoading(true);
          setDateRange({ dari: "", sampai: "" });
          setAppliedDateRange({ dari: "", sampai: "" });
          setPage(1);
        }}>
          Reset
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm"
        >
          {error}
          <button type="button" className="ml-3 underline" onClick={() => void load()}>
            Coba lagi
          </button>
        </div>
      ) : null}

      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-surface-low text-xs text-text-muted">
              <tr>
                {["Mahasiswa", "Program studi", "Organisasi", "Diajukan", "Alasan", "Bukti", "Status", "Aksi"].map(
                  (h) => (
                    <th key={h} className="px-4 py-3">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {loading && <SkeletonTableRows cols={8} rows={5} />}
              {!loading && rows.filter((r) => {
                const q = searchQuery.trim().toLowerCase();
                return !q || r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q) || r.nama_organisasi.toLowerCase().includes(q) || r.nama_prodi.toLowerCase().includes(q);
              }).length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-text-muted">
                    {rows.length > 0 ? "Tidak ada pengajuan yang cocok dengan pencarian." : `Tidak ada pengajuan berstatus ${statusLabel[status].toLowerCase()}.`}
                  </td>
                </tr>
              )}
              {!loading &&
                rows.filter((r) => {
                  const q = searchQuery.trim().toLowerCase();
                  return !q || r.nama.toLowerCase().includes(q) || r.nim.toLowerCase().includes(q) || r.nama_organisasi.toLowerCase().includes(q) || r.nama_prodi.toLowerCase().includes(q);
                }).map((row) => (
                  <tr key={row.id_pengajuan} className="border-t border-border transition-colors hover:bg-surface-low/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{row.nama}</div>
                      <div className="text-xs text-text-muted">NIM {row.nim}</div>
                    </td>
                    <td className="px-4 py-3">{row.nama_prodi}</td>
                    <td className="px-4 py-3">{row.nama_organisasi}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">{formatSubmittedAt(row.diajukan_pada)}</td>
                    <td className="max-w-[240px] px-4 py-3">{row.alasan}</td>
                    <td className="px-4 py-3">
                      {row.bukti_url ? (
                        <a
                          href={row.bukti_url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-brand underline"
                        >
                          Lihat bukti
                        </a>
                      ) : (
                        <span className="text-text-muted">Tidak tersedia</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          row.status === "APPROVED"
                            ? "success"
                            : row.status === "REJECTED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {row.status}
                      </Badge>
                      {row.catatan_admin ? (
                        <p className="mt-1 max-w-40 text-xs text-text-muted">{row.catatan_admin}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {row.status === "PENDING" ? (
                        <Button
                          size="xs"
                          onClick={() => {
                            setSelected(row);
                            setRejectNote("");
                            setModalError("");
                          }}
                        >
                          Tinjau
                        </Button>
                      ) : (
                        <span className="text-xs text-text-muted">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} total={total} pageSize={20} onPageChange={(nextPage) => { setLoading(true); setPage(nextPage); }} disabled={loading} />
      </Card>

      {selected ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-app-title"
          onClick={() => {
            if (!busy) {
              setSelected(null);
              setModalError("");
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand/40 p-4 backdrop-blur-[2px]"
        >
          <Card
            className="max-h-[90svh] w-full max-w-xl overflow-y-auto"
            padding="lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between gap-3">
              <div>
                <h2 id="review-app-title" className="font-[Poppins] text-xl font-semibold">
                  Tinjau pengajuan
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  {selected.nama} · {selected.nim}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                disabled={busy}
                onClick={() => {
                  setSelected(null);
                  setModalError("");
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-text-muted hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              <p>
                <strong>Program studi:</strong> {selected.nama_prodi}
              </p>
              <p>
                <strong>Organisasi:</strong> {selected.nama_organisasi}
              </p>
              <p>
                <strong>Alasan:</strong> {selected.alasan}
              </p>
              {selected.bukti_url ? (
                <p>
                  <strong>Bukti:</strong>{" "}
                  <a
                    href={selected.bukti_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-brand underline"
                  >
                    Buka dokumen bukti
                  </a>
                </p>
              ) : null}
            </div>

            <label className="mt-5 block text-sm font-semibold">
              Catatan Admin (wajib jika ditolak)
              <textarea
                value={rejectNote}
                onChange={(e) => {
                  setRejectNote(e.target.value);
                  if (modalError) setModalError("");
                }}
                rows={3}
                placeholder="Jelaskan alasan penolakan…"
                className="mt-2 w-full rounded-xl border border-border bg-surface p-3 text-sm font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
              />
            </label>

            {modalError ? (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm"
              >
                {modalError}
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  setSelected(null);
                  setModalError("");
                }}
                disabled={busy}
              >
                Kembali
              </Button>
              <Button variant="danger" onClick={() => void reject()} disabled={busy}>
                {busy ? "Memproses…" : "Tolak"}
              </Button>
              <Button onClick={() => void approve()} disabled={busy}>
                {busy ? "Memproses…" : "Setujui"}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </section>
  );
}
