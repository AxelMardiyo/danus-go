import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import ExportButtons from "../../components/ui/ExportButtons";
import Icon from "../../components/ui/Icon";
import PaginationBar from "../../components/ui/PaginationBar";
import { Skeleton, SkeletonChart, SkeletonTableRows } from "../../components/ui/Skeleton";
import { useAuth } from "../../contexts/AuthContext";
import { getSellerApplications } from "../../services/adminService";
import { safeFetch, readJsonError } from "../../services/apiClient";
import { getHeatmapData, getOlapData } from "../../services/olapService";
import type { HeatmapDataRow, OlapDataRow, OlapSummary } from "../../types/olap";
import { exportToCsv, exportToXlsx } from "../../utils/exportData";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
const idr = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const fmtNum = (n: number) => new Intl.NumberFormat("id-ID").format(n);
const compactIdr = (n: number) => {
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)} rb`;
  return idr(n);
};
const shortDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short" }).format(d);
};
const orgs = [
  ["BEM Fasilkom", "Nadia Rahma", "20 Nov 2026", "APPROVED"],
  ["UKM Basket", "Raka Pratama", "21 Nov 2026", "PENDING"],
  ["Komunitas Rasa", "Citra Putri", "19 Nov 2026", "REJECTED"],
];
const tone = (status: string) => (status === "APPROVED" || status === "OPEN" || status === "COMPLETED" ? "success" : status === "PENDING" || status === "PAID" ? "warning" : ("danger" as const));
function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card>
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-2 font-[Poppins] text-xl font-semibold">{value}</p>
      {note && <p className="mt-2 text-[11px] text-text-muted">{note}</p>}
    </Card>
  );
}
function Overlay({ title, subtitle, children, onClose, footer }: { title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; footer?: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[70] flex items-center justify-center bg-brand/35 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="max-h-[90svh] w-full max-w-[430px] overflow-y-auto rounded-[24px] border border-border bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-end">
          <button type="button" aria-label="Tutup dialog" className="flex h-11 w-11 items-center justify-center rounded-xl text-text-muted hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <h2 className="mt-1 font-[Poppins] text-xl font-semibold leading-tight text-brand">{title}</h2>
        {subtitle && <p className="mt-2 text-sm leading-5 text-text-muted">{subtitle}</p>}
        <div className="mt-4 space-y-4 text-sm text-text-primary">{children}</div>
        {footer && <div className="mt-5 space-y-2">{footer}</div>}
      </div>
    </div>
  );
}
function ContextNote({ children, tone = "sage" }: { children: React.ReactNode; tone?: "sage" | "warning" | "danger" }) {
  const colors = tone === "warning" ? "bg-mustard-container text-mustard-text" : tone === "danger" ? "bg-terracotta-container text-terracotta-text" : "bg-brand-container text-brand";
  return <div className={`rounded-[12px] p-3 text-xs leading-5 font-medium ${colors}`}>{children}</div>;
}
function Table({
  headings,
  rows,
  actions,
  page,
  total,
  onPageChange,
}: {
  headings: string[];
  rows: string[][];
  actions?: (row: string[]) => React.ReactNode;
  page?: number;
  total?: number;
  onPageChange?: (nextPage: number) => void;
}) {
  const [internalPage, setInternalPage] = useState(1);
  const serverMode = page !== undefined && total !== undefined && onPageChange !== undefined;
  const currentPage = serverMode ? page : internalPage;
  const pagedRows = serverMode ? rows : rows.slice((internalPage - 1) * 20, internalPage * 20);
  const totalCount = serverMode ? total : rows.length;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="min-w-[760px] w-full text-left text-sm">
          <thead className="bg-surface-low text-xs text-text-muted">
            <tr>
              {headings.map((h) => (
                <th key={h} className="px-5 py-3 font-semibold">
                  {h}
                </th>
              ))}
              {actions && <th className="px-5 py-3">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((r, i) => (
              <tr key={`${r[0]}-${i}`} className="border-t border-border">
                <td className="px-5 py-3 font-semibold">{r[0]}</td>
                {r.slice(1, -1).map((c, j) => (
                  <td key={j} className="px-5 py-3 text-text-secondary">
                    {c}
                  </td>
                ))}
                <td className="px-5 py-3">
                  <Badge variant={tone(r.at(-1) ?? "")}>{r.at(-1)}</Badge>
                </td>
                {actions && <td className="px-5 py-3">{actions(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationBar
        page={currentPage}
        total={totalCount}
        pageSize={20}
        onPageChange={serverMode ? onPageChange : setInternalPage}
      />
    </>
  );
}
interface AdminOrgRow {
  id_organisasi: number;
  nama_organisasi: string;
  nama_proker?: string;
  nama_fakultas?: string;
}

export function AdminOverviewPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<OlapSummary | null>(null);
  const [dailyRows, setDailyRows] = useState<OlapDataRow[]>([]);
  const [orgOlapRows, setOrgOlapRows] = useState<OlapDataRow[]>([]);
  const [orgList, setOrgList] = useState<AdminOrgRow[]>([]);
  const [heatmapRows, setHeatmapRows] = useState<HeatmapDataRow[]>([]);
  const [pendingApps, setPendingApps] = useState(0);
  const [usersTotal, setUsersTotal] = useState(0);
  const [orgQuery, setOrgQuery] = useState("");
  const [orgPage, setOrgPage] = useState(1);
  const [dateRange, setDateRange] = useState({ dari: "", sampai: "" });
  const [appliedDateRange, setAppliedDateRange] = useState({ dari: "", sampai: "" });

  const fetchOverviewData = useCallback(async (authToken: string) => {
    const headers = { Authorization: `Bearer ${authToken}`, Accept: "application/json" };
    const [olapHari, olapOrg, heatmap, apps, orgRes, usersRes] = await Promise.all([
      getOlapData(authToken, { group_by: "hari", dari: appliedDateRange.dari || undefined, sampai: appliedDateRange.sampai || undefined }),
      getOlapData(authToken, { group_by: "organisasi", dari: appliedDateRange.dari || undefined, sampai: appliedDateRange.sampai || undefined }),
      getHeatmapData(authToken, { dari: appliedDateRange.dari || undefined, sampai: appliedDateRange.sampai || undefined }),
      getSellerApplications(authToken, "PENDING", 1, 1),
      safeFetch(`${API_BASE_URL}/admin/organisasi`, { headers }).then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat organisasi"));
        return (await res.json()) as AdminOrgRow[];
      }),
      safeFetch(`${API_BASE_URL}/admin/users?limit=1`, { headers }).then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat total pengguna"));
        return (await res.json()) as { total?: number };
      }),
    ]);
    return { olapHari, olapOrg, heatmap, apps, orgRes, usersRes };
  }, [appliedDateRange]);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOverviewData(token);
      setSummary(res.olapHari.ringkasan);
      setDailyRows(res.olapHari.data);
      setOrgOlapRows(res.olapOrg.data);
      setHeatmapRows(res.heatmap.data);
      setPendingApps(res.apps.total);
      setOrgList(Array.isArray(res.orgRes) ? res.orgRes : []);
      setUsersTotal(res.usersRes.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat ringkasan platform.");
    } finally {
      setLoading(false);
    }
  }, [token, fetchOverviewData]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetchOverviewData(token)
      .then((res) => {
        if (!active) return;
        setSummary(res.olapHari.ringkasan);
        setDailyRows(res.olapHari.data);
        setOrgOlapRows(res.olapOrg.data);
        setHeatmapRows(res.heatmap.data);
        setPendingApps(res.apps.total);
        setOrgList(Array.isArray(res.orgRes) ? res.orgRes : []);
        setUsersTotal(res.usersRes.total ?? 0);
        setError(null);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || "Gagal memuat ringkasan platform.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, fetchOverviewData]);

  const weekly = useMemo(() => {
    const sorted = [...dailyRows]
      .filter((r) => r.tanggal)
      .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
    return appliedDateRange.dari || appliedDateRange.sampai ? sorted : sorted.slice(-7);
  }, [dailyRows, appliedDateRange]);

  const maxWeeklyOmzet = useMemo(
    () => Math.max(...weekly.map((w) => w.omzet), 1),
    [weekly],
  );
  const weeklyTotal = useMemo(() => weekly.reduce((sum, w) => sum + w.omzet, 0), [weekly]);
  const weeklyPeak = useMemo(
    () => weekly.reduce<OlapDataRow | null>((best, row) => (!best || row.omzet > best.omzet ? row : best), null),
    [weekly],
  );

  const busyHours = useMemo(() => {
    const map = new Map<number, { jam: number; kuantitas: number; omzet: number }>();
    for (const item of heatmapRows) {
      const prev = map.get(item.jam) ?? { jam: item.jam, kuantitas: 0, omzet: 0 };
      prev.kuantitas += item.kuantitas;
      prev.omzet += item.omzet;
      map.set(item.jam, prev);
    }
    return [...map.values()].sort((a, b) => b.kuantitas - a.kuantitas).slice(0, 4);
  }, [heatmapRows]);

  const maxHourQty = useMemo(
    () => Math.max(...busyHours.map((h) => h.kuantitas), 1),
    [busyHours],
  );

  const mergedOrgRows = useMemo(() => {
    const perfByName = new Map<string, OlapDataRow>();
    for (const row of orgOlapRows) {
      if (row.organisasi) perfByName.set(row.organisasi.toLowerCase(), row);
    }
    const base = orgList.length
      ? orgList.map((org) => {
          const perf = perfByName.get(org.nama_organisasi.toLowerCase());
          return {
            id: org.id_organisasi,
            nama: org.nama_organisasi,
            proker: org.nama_proker ?? "",
            fakultas: org.nama_fakultas ?? "—",
            transaksi: perf?.jumlah_transaksi ?? 0,
            kuantitas: perf?.kuantitas ?? 0,
            omzet: perf?.omzet ?? 0,
            laba: perf?.laba ?? 0,
          };
        })
      : orgOlapRows.map((row, idx) => ({
          id: idx + 1,
          nama: row.organisasi ?? "—",
          proker: "",
          fakultas: "—",
          transaksi: row.jumlah_transaksi,
          kuantitas: row.kuantitas,
          omzet: row.omzet,
          laba: row.laba,
        }));

    return base.sort((a, b) => b.omzet - a.omzet);
  }, [orgList, orgOlapRows]);

  const filteredOrgRows = useMemo(() => {
    const q = orgQuery.trim().toLowerCase();
    if (!q) return mergedOrgRows;
    return mergedOrgRows.filter(
      (r) =>
        r.nama.toLowerCase().includes(q) ||
        r.proker.toLowerCase().includes(q) ||
        r.fakultas.toLowerCase().includes(q),
    );
  }, [mergedOrgRows, orgQuery]);

  const pagedOrgRows = filteredOrgRows.slice((orgPage - 1) * 20, orgPage * 20);
  const weeklyRangeLabel =
    weekly.length >= 2
      ? `${shortDate(weekly[0].tanggal!)} – ${shortDate(weekly[weekly.length - 1].tanggal!)}`
      : "7 hari terakhir";

  return (
    <section className="space-y-5 text-text-primary">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-text-muted">Admin / Ringkasan</p>
          <h1 className="mt-1 font-[Poppins] text-2xl font-semibold tracking-tight text-brand">Ringkasan platform</h1>
          <p className="mt-1 text-sm text-text-muted">Gambaran operasional DanusGo dan performa transaksi kampus.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">Sistem online</Badge>
          <label className="text-[11px] font-semibold text-text-secondary">
            Dari
            <input
              type="date"
              value={dateRange.dari}
              onChange={(e) => setDateRange((range) => ({ ...range, dari: e.target.value }))}
              className="ml-1 h-8 rounded-[8px] border border-border bg-surface px-2 text-xs font-normal"
            />
          </label>
          <label className="text-[11px] font-semibold text-text-secondary">
            Sampai
            <input
              type="date"
              value={dateRange.sampai}
              onChange={(e) => setDateRange((range) => ({ ...range, sampai: e.target.value }))}
              className="ml-1 h-8 rounded-[8px] border border-border bg-surface px-2 text-xs font-normal"
            />
          </label>
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => {
              if (dateRange.dari && dateRange.sampai && dateRange.dari > dateRange.sampai) {
                setError("Tanggal dari tidak boleh melewati tanggal sampai.");
                return;
              }
              setError(null);
              setLoading(true);
              setAppliedDateRange({ ...dateRange });
              setOrgPage(1);
            }}
          >
            Terapkan
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={loading || (!dateRange.dari && !dateRange.sampai)}
            onClick={() => {
              setLoading(true);
              setDateRange({ dari: "", sampai: "" });
              setAppliedDateRange({ dari: "", sampai: "" });
              setOrgPage(1);
            }}
          >
            Reset
          </Button>
          <ExportButtons
            size="sm"
            disabled={loading || !summary}
            onExportCsv={() => {
              const headers = ["Organisasi", "Program Kerja", "Fakultas", "Transaksi", "Kuantitas", "Omzet", "Laba"];
              const rows = filteredOrgRows.map((r) => [r.nama, r.proker, r.fakultas, r.transaksi, r.kuantitas, r.omzet, r.laba]);
              exportToCsv("ringkasan-platform-danusgo", headers, rows);
            }}
            onExportXlsx={() => {
              exportToXlsx("ringkasan-platform-danusgo", [
                {
                  name: "Ringkasan KPI",
                  headers: ["Metrik", "Nilai"],
                  rows: [
                    ["Total Omzet", summary?.total_omzet ?? 0],
                    ["Total Laba", summary?.laba ?? 0],
                    ["Total Transaksi", summary?.jumlah_transaksi ?? 0],
                    ["Total Kuantitas", summary?.kuantitas ?? 0],
                    ["Organisasi Terdaftar", orgList.length],
                    ["Pengajuan Pending", pendingApps],
                    ["Pengguna Terdaftar", usersTotal],
                    ["Produk Terlaris", summary?.produk_terlaris?.nama_produk ?? "—"],
                  ],
                },
                {
                  name: "Tren 7 Hari",
                  headers: ["Tanggal", "Transaksi", "Kuantitas", "Omzet", "Laba"],
                  rows: weekly.map((w) => [w.tanggal ?? "", w.jumlah_transaksi, w.kuantitas, w.omzet, w.laba]),
                },
                {
                  name: "Jam Tersibuk",
                  headers: ["Jam", "Kuantitas", "Omzet"],
                  rows: busyHours.map((h) => [`${String(h.jam).padStart(2, "0")}:00`, h.kuantitas, h.omzet]),
                },
                {
                  name: "Rekap Organisasi",
                  headers: ["Organisasi", "Program Kerja", "Fakultas", "Transaksi", "Kuantitas", "Omzet", "Laba"],
                  rows: filteredOrgRows.map((r) => [r.nama, r.proker, r.fakultas, r.transaksi, r.kuantitas, r.omzet, r.laba]),
                },
              ]);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            aria-label="Muat ulang ringkasan"
            title="Muat ulang"
            className="w-9 px-0"
            onClick={() => void loadOverview()}
            disabled={loading}
          >
            <Icon name="refresh" size={15} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
          <span>{error}</span>
          <Button size="xs" variant="outline" onClick={() => void loadOverview()}>
            Coba lagi
          </Button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border border-border bg-surface" padding="md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-text-muted">Total omzet</p>
            <span className="rounded-md bg-sage px-2 py-0.5 text-[11px] font-semibold text-sage-text">
              DW Aktif
            </span>
          </div>
          <div className="mt-2 font-[Poppins] text-xl font-semibold text-text-primary tabular-nums">
            {loading && !summary ? <Skeleton className="h-7 w-24" /> : compactIdr(summary?.total_omzet ?? 0)}
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Laba bersih {summary ? compactIdr(summary.laba) : "—"}
          </p>
        </Card>

        <Card className="border border-border bg-surface" padding="md">
          <p className="text-xs font-medium text-text-muted">Total transaksi</p>
          <div className="mt-2 font-[Poppins] text-xl font-semibold text-text-primary tabular-nums">
            {loading && !summary ? <Skeleton className="h-7 w-20" /> : fmtNum(summary?.jumlah_transaksi ?? 0)}
          </div>
          <p className="mt-1 text-xs text-text-muted">
            {summary ? `${fmtNum(summary.kuantitas)} porsi terjual` : "—"}
          </p>
        </Card>

        <Card className="border border-border bg-surface" padding="md">
          <p className="text-xs font-medium text-text-muted">Organisasi terdaftar</p>
          <div className="mt-2 font-[Poppins] text-xl font-semibold text-text-primary tabular-nums">
            {loading && !orgList.length ? <Skeleton className="h-7 w-16" /> : fmtNum(orgList.length)}
          </div>
          <p className="mt-1 text-xs text-text-muted">
            {pendingApps > 0 ? `${pendingApps} pengajuan menunggu` : "Semua pengajuan ditinjau"}
          </p>
        </Card>

        <Card className="border border-border bg-surface" padding="md">
          <p className="text-xs font-medium text-text-muted">Pengguna terdaftar</p>
          <div className="mt-2 font-[Poppins] text-xl font-semibold text-text-primary tabular-nums">
            {loading && !usersTotal ? <Skeleton className="h-7 w-20" /> : fmtNum(usersTotal)}
          </div>
          <p className="mt-1 line-clamp-1 text-xs text-text-muted" title={summary?.produk_terlaris?.nama_produk ?? ""}>
            Terlaris: {summary?.produk_terlaris?.nama_produk ?? "—"}
          </p>
        </Card>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-12">
        <Card className="flex flex-col border border-border bg-surface lg:col-span-8" padding="md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-[Poppins] text-sm font-semibold">{appliedDateRange.dari || appliedDateRange.sampai ? "Tren omzet pada rentang pilihan" : "Tren omzet 7 hari terakhir"}</h2>
              <p className="mt-0.5 text-xs text-text-muted">{weeklyRangeLabel} · Data harian dari Data Warehouse</p>
            </div>
            <Button variant="secondary" size="xs" onClick={() => navigate("/admin/olap")}>
              <span>Detail OLAP</span>
              <Icon name="arrowRight" size={13} />
            </Button>
          </div>

          {loading && !weekly.length ? (
            <SkeletonChart bars={7} />
          ) : weekly.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-14 text-sm text-text-muted">
              Belum ada data transaksi harian di Data Warehouse.
            </div>
          ) : (
            <>
              <div className="mt-5 h-44 flex-1 overflow-x-auto border-b border-border">
                <div className="flex h-full items-end gap-2.5 px-1 pb-2" style={{ minWidth: `${Math.max(320, weekly.length * 48)}px` }}>
                  {weekly.map((item, i) => {
                    const pct = Math.max(12, Math.round((item.omzet / maxWeeklyOmzet) * 100));
                    const isLatest = i === weekly.length - 1;
                    return (
                      <div
                        key={item.tanggal ?? i}
                        className="group flex h-full min-w-[38px] flex-1 flex-col items-center justify-end gap-1.5"
                        title={`${item.tanggal}: ${idr(item.omzet)} (${fmtNum(item.jumlah_transaksi)} transaksi)`}
                      >
                        <span className="text-[11px] font-medium text-text-muted tabular-nums">
                          {compactIdr(item.omzet)}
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
                  <p className="text-text-muted">{appliedDateRange.dari || appliedDateRange.sampai ? "Total rentang" : "Total 7 hari"}</p>
                  <p className="mt-0.5 font-semibold text-text-primary tabular-nums">{compactIdr(weeklyTotal)}</p>
                </div>
                <div>
                  <p className="text-text-muted">Rata-rata / hari</p>
                  <p className="mt-0.5 font-semibold text-text-primary tabular-nums">
                    {compactIdr(weeklyTotal / Math.max(1, weekly.length))}
                  </p>
                </div>
                <div>
                  <p className="text-text-muted">Puncak harian</p>
                  <p className="mt-0.5 font-semibold text-brand tabular-nums">
                    {weeklyPeak?.tanggal ? `${shortDate(weeklyPeak.tanggal)} (${compactIdr(weeklyPeak.omzet)})` : "—"}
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
              <Badge variant={pendingApps > 0 ? "warning" : "success"}>
                {pendingApps > 0 ? `${pendingApps} menunggu` : "Selesai"}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs leading-5 text-text-muted">
              {pendingApps > 0
                ? `${pendingApps} pengajuan seller perlu ditinjau agar organisasi dapat mulai berjualan.`
                : "Seluruh pengajuan seller sudah ditinjau."}
            </p>
            <Button variant="secondary" size="xs" className="mt-3 w-full" onClick={() => navigate("/admin/pengajuan")}>
              <span>Tinjau pengajuan</span>
              <Icon name="arrowRight" size={13} />
            </Button>
          </Card>

          <Card className="flex-1 border border-border bg-surface" padding="md">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-[Poppins] text-sm font-semibold">Jam pengambilan tersibuk</h2>
              <span className="text-[11px] font-medium text-text-muted">Top 4</span>
            </div>
            <p className="mt-0.5 text-xs text-text-muted">Akumulasi kuantitas unit per jam</p>

            {busyHours.length === 0 ? (
              <p className="mt-6 text-xs text-text-muted">Belum ada data jam pengambilan.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {busyHours.map((slot, idx) => {
                  const pct = Math.max(8, Math.round((slot.kuantitas / maxHourQty) * 100));
                  return (
                    <div key={slot.jam} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-text-primary tabular-nums">
                          {String(slot.jam).padStart(2, "0")}:00 WIB
                        </span>
                        <span className="text-text-muted tabular-nums">
                          {fmtNum(slot.kuantitas)} unit
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-low">
                        <div
                          className={`h-full rounded-full ${idx === 0 ? "bg-brand" : "bg-brand/55"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="border border-border bg-surface" padding="none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-[Poppins] text-sm font-semibold">Rekap performa organisasi</h2>
            <p className="mt-0.5 text-xs text-text-muted">{filteredOrgRows.length} organisasi · diurutkan berdasarkan omzet tertinggi</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={orgQuery}
              onChange={(e) => {
                setOrgQuery(e.target.value);
                setOrgPage(1);
              }}
              placeholder="Cari organisasi atau fakultas…"
              className="h-8 w-52 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
            />
            <Button variant="secondary" size="xs" onClick={() => navigate("/admin/master")}>
              <span>Kelola master</span>
              <Icon name="arrowRight" size={13} />
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[780px] w-full text-left text-sm">
            <thead className="bg-surface-low text-xs text-text-muted">
              <tr>
                <th className="px-5 py-3 font-semibold">Organisasi</th>
                <th className="px-5 py-3 font-semibold">Fakultas</th>
                <th className="px-5 py-3 font-semibold">Transaksi</th>
                <th className="px-5 py-3 font-semibold">Kuantitas</th>
                <th className="px-5 py-3 font-semibold">Omzet</th>
                <th className="px-5 py-3 font-semibold">Laba</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && pagedOrgRows.length === 0 ? (
                <SkeletonTableRows cols={7} rows={5} />
              ) : pagedOrgRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-text-muted">
                    Tidak ada organisasi yang cocok.
                  </td>
                </tr>
              ) : (
                pagedOrgRows.map((row) => (
                  <tr key={`${row.id}-${row.nama}`} className="border-t border-border hover:bg-surface-low/60">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-text-primary">{row.nama}</p>
                      {row.proker ? <p className="text-xs text-text-muted">{row.proker}</p> : null}
                    </td>
                    <td className="px-5 py-3 text-xs text-text-secondary">{row.fakultas}</td>
                    <td className="px-5 py-3 tabular-nums text-text-secondary">{fmtNum(row.transaksi)}</td>
                    <td className="px-5 py-3 tabular-nums text-text-secondary">{fmtNum(row.kuantitas)}</td>
                    <td className="px-5 py-3 font-medium tabular-nums text-text-primary">{idr(row.omzet)}</td>
                    <td className="px-5 py-3 font-semibold tabular-nums text-brand">{idr(row.laba)}</td>
                    <td className="px-5 py-3">
                      <Badge variant={row.transaksi > 0 ? "success" : "neutral"}>
                        {row.transaksi > 0 ? "Aktif" : "Belum ada"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={orgPage} total={filteredOrgRows.length} pageSize={20} onPageChange={setOrgPage} disabled={loading} />
      </Card>
    </section>
  );
}
export function AdminOrganizationsPage() {
  const { token } = useAuth();
  const [query, setQuery] = useState("");
  const [fakultasFilter, setFakultasFilter] = useState("ALL");
  const [orgRows, setOrgRows] = useState<string[][]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;
    safeFetch(`${API_BASE_URL}/admin/organisasi`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat organisasi"));
        return res.json();
      })
      .then((data: Array<{ id_organisasi: number; nama_organisasi: string; nama_proker: string; nama_fakultas?: string; rekening_tujuan: string }>) => {
        if (!active) return;
        const mapped = data.map((o) => [
          o.nama_organisasi,
          o.nama_proker,
          o.nama_fakultas ?? "-",
          o.rekening_tujuan,
        ]);
        setOrgRows(mapped);
      })
      .catch(() => {
        if (active) setOrgRows(orgs);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const fakultasOptions = useMemo(() => {
    const set = new Set(orgRows.map((r) => r[2]).filter((f) => f && f !== "-"));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [orgRows]);

  const filteredOrgs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orgRows.filter((row) => {
      const matchesQuery =
        !q ||
        row[0].toLowerCase().includes(q) ||
        row[1].toLowerCase().includes(q) ||
        row[2].toLowerCase().includes(q);
      const matchesFakultas = fakultasFilter === "ALL" || row[2] === fakultasFilter;
      return matchesQuery && matchesFakultas;
    });
  }, [orgRows, query, fakultasFilter]);
  return (
    <section>
      <div>
        <h1 className="font-[Poppins] text-2xl font-semibold">Organisasi</h1>
        <p className="mt-2 text-sm text-text-muted">Daftar organisasi danus yang terdaftar di platform.</p>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Metric label="Total organisasi" value={loading ? "..." : String(orgRows.length)} />
        <Metric label="Hasil filter" value={loading ? "..." : String(filteredOrgs.length)} />
      </div>
      <Card className="mt-6" padding="none">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari organisasi, proker, atau fakultas"
            className="h-9 flex-1 min-w-[200px] rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
          />
          <select
            aria-label="Filter fakultas organisasi"
            value={fakultasFilter}
            onChange={(e) => setFakultasFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
          >
            <option value="ALL">Fakultas: Semua</option>
            {fakultasOptions.map((fak) => (
              <option key={fak} value={fak}>
                {fak}
              </option>
            ))}
          </select>
          <ExportButtons
            size="sm"
            disabled={!filteredOrgs.length}
            onExportCsv={() => exportToCsv("daftar-organisasi", ["Organisasi", "Proker", "Fakultas", "Rekening Tujuan"], filteredOrgs)}
            onExportXlsx={() => exportToXlsx("daftar-organisasi", [{ name: "Organisasi", headers: ["Organisasi", "Proker", "Fakultas", "Rekening Tujuan"], rows: filteredOrgs }])}
          />
        </div>
        {loading ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-low text-xs uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="px-5 py-3">Organisasi</th>
                  <th className="px-5 py-3">Proker</th>
                  <th className="px-5 py-3">Fakultas</th>
                  <th className="px-5 py-3">Rekening tujuan</th>
                </tr>
              </thead>
              <tbody>
                <SkeletonTableRows cols={4} rows={5} />
              </tbody>
            </table>
          </div>
        ) : (
          <Table
            headings={["Organisasi", "Proker", "Fakultas", "Rekening tujuan"]}
            rows={filteredOrgs}
          />
        )}
      </Card>
    </section>
  );
}
export function AdminStandsPage() {
  const { token } = useAuth();
  const [modal, setModal] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [standRows, setStandRows] = useState<string[][]>([]);
  const [summary, setSummary] = useState({ open_count: 0, upcoming_count: 0, closed_count: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [dateRange, setDateRange] = useState({ dari: "", sampai: "" });
  const [appliedDateRange, setAppliedDateRange] = useState({ dari: "", sampai: "" });

  useEffect(() => {
    if (!token) return;
    let active = true;
    const params = new URLSearchParams({ limit: "20", page: String(page) });
    if (appliedDateRange.dari) params.set("dari", appliedDateRange.dari);
    if (appliedDateRange.sampai) params.set("sampai", appliedDateRange.sampai);
    if (query.trim()) params.set("q", query.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    safeFetch(`${API_BASE_URL}/admin/stand?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat stand"));
        return res.json();
      })
      .then((data: {
        items: Array<{
          id_sesi: number;
          nama_organisasi: string;
          nama_proker: string;
          nama_spot: string;
          tanggal_jualan: string;
          jam_mulai: string;
          jam_selesai: string;
          status_sesi: string;
          total_pesanan: number;
        }>;
        summary: { open_count: number; upcoming_count: number; closed_count: number };
        total?: number;
      }) => {
        if (!active) return;
        setLoadError("");
        setStandRows(
          data.items.map((s) => [
            `${s.nama_organisasi} (${s.nama_proker})`,
            `${s.tanggal_jualan} ${s.jam_mulai}-${s.jam_selesai}`,
            s.nama_spot,
            s.status_sesi,
            `${s.total_pesanan} pesanan`,
          ])
        );
        setTotal(data.total ?? data.items.length);
        if (data.summary) setSummary(data.summary);
      })
      .catch((err: Error) => {
        if (!active) return;
        setStandRows([]);
        setTotal(0);
        setLoadError(err.message || "Gagal memuat stand.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, appliedDateRange, query, statusFilter, page]);
  return (
    <section>
      <div>
        <h1 className="font-[Poppins] text-2xl font-semibold">Moderasi stand</h1>
        <p className="mt-2 text-sm text-text-muted">Tinjau stand aktif dan laporan pembeli.</p>
      </div>
      <Card className="mt-6 bg-terracotta-container">
        <strong className="font-[Poppins]">Perlu perhatian</strong>
        <p className="mt-1 text-sm text-text-secondary">Terdapat 3 laporan pembeli yang harus ditinjau.</p>
        <Button size="xs" variant="secondary" className="mt-3" onClick={() => setModal("Laporan pembeli")}>
          Lihat laporan (3)
        </Button>
      </Card>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Metric label="Stand OPEN" value={loading ? "..." : String(summary.open_count)} />
        <Metric label="Stand UPCOMING" value={loading ? "..." : String(summary.upcoming_count)} />
        <Metric label="Stand CLOSED" value={loading ? "..." : String(summary.closed_count)} />
      </div>
      <Card className="mt-6" padding="none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="font-[Poppins] text-base font-semibold">Daftar stand</h2>
          <ExportButtons
            size="sm"
            disabled={!standRows.length}
            onExportCsv={() => exportToCsv("moderasi-stand", ["Stand / Organisasi", "Tanggal & Waktu Sesi", "Lokasi Pickup", "Status", "Pesanan"], standRows)}
            onExportXlsx={() => exportToXlsx("moderasi-stand", [{ name: "Stand", headers: ["Stand / Organisasi", "Tanggal & Waktu Sesi", "Lokasi Pickup", "Status", "Pesanan"], rows: standRows }])}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
          <input
            value={query}
            onChange={(e) => {
              setLoading(true);
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari stand, jenis jualan, atau lokasi pickup"
            className="h-9 flex-1 min-w-[200px] rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
          />
          <select
            aria-label="Filter status stand"
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
          >
            <option value="ALL">Status: Semua</option>
            <option value="OPEN">OPEN</option>
            <option value="UPCOMING">UPCOMING</option>
            <option value="CLOSED">CLOSED</option>
          </select>
          <label className="text-[11px] font-semibold text-text-secondary">
            Dari<input type="date" value={dateRange.dari} onChange={(e) => setDateRange((range) => ({ ...range, dari: e.target.value }))} className="ml-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
          </label>
          <label className="text-[11px] font-semibold text-text-secondary">
            Sampai<input type="date" value={dateRange.sampai} onChange={(e) => setDateRange((range) => ({ ...range, sampai: e.target.value }))} className="ml-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
          </label>
          <Button size="sm" onClick={() => {
            if (dateRange.dari && dateRange.sampai && dateRange.dari > dateRange.sampai) {
              setNotice("Tanggal dari tidak boleh melewati tanggal sampai.");
              return;
            }
            setNotice("");
            setLoading(true);
            setPage(1);
            setAppliedDateRange({ ...dateRange });
          }} disabled={loading}>Terapkan tanggal</Button>
        </div>
        {loadError && <p role="alert" className="border-b border-border px-4 py-2 text-xs font-medium text-terracotta-text">{loadError}</p>}
        <Table
          headings={["Stand / organisasi", "Tanggal & waktu sesi", "Lokasi pickup", "Status", "Pesanan"]}
          rows={standRows}
          page={page}
          total={total}
          onPageChange={(nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }}
          actions={(row) => (
            <Button
              size="xs"
              variant="secondary"
              onClick={() => {
                setModal(row[0]);
              }}
            >
              Moderasi
            </Button>
          )}
        />
      </Card>
      {modal && (
        <Overlay
          title={modal === "Laporan pembeli" ? "Laporan pembeli" : "Stand dinonaktifkan"}
          subtitle={modal === "Laporan pembeli" ? "3 laporan · Tinjau sebelum mengambil tindakan." : "Konfirmasi tindakan moderasi."}
          onClose={() => setModal(null)}
          footer={
            modal === "Laporan pembeli" ? (
              <Button fullWidth onClick={() => setModal("UKM Basket")}>
                Tinjau UKM Basket
              </Button>
            ) : (
              <>
                <Button
                  fullWidth
                  onClick={() => {
                    setNotice(`${modal} dinonaktifkan dalam mode tampilan.`);
                    setModal(null);
                  }}
                >
                  Konfirmasi nonaktifkan
                </Button>
                <Button variant="secondary" fullWidth onClick={() => setModal(null)}>
                  Batalkan
                </Button>
              </>
            )
          }
        >
          <>
            {modal === "Laporan pembeli" ? (
              <>
                <strong>UKM Basket · 1 laporan</strong>
                <p>Informasi jadwal pickup tidak sesuai dengan waktu di etalase.</p>
                <ContextNote tone="warning">Prioritaskan laporan keamanan pangan dan informasi menu yang tidak sesuai.</ContextNote>
                <strong>Komunitas Rasa · 2 laporan</strong>
                <p>Informasi bahan makanan dan kontak panitia perlu diperjelas.</p>
              </>
            ) : (
              <>
                <Badge variant="danger">NONAKTIF</Badge>
                <ContextNote tone="warning">Pesanan baru dihentikan. Pesanan yang sudah dibayar tetap harus diselesaikan.</ContextNote>
              </>
            )}
          </>
        </Overlay>
      )}
      {notice && (
        <div className="mt-4">
          <ContextNote>{notice}</ContextNote>
        </div>
      )}
    </section>
  );
}
export function AdminTransactionsPage() {
  const { token } = useAuth();
  const [selected, setSelected] = useState<string[] | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [txRows, setTxRows] = useState<string[][]>([]);
  const [summary, setSummary] = useState({ gmv_hari_ini: 0, gmv_rentang: 0, pending_count: 0, completed_count: 0, total_count: 0 });
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ dari: "", sampai: "" });
  const [appliedDateRange, setAppliedDateRange] = useState({ dari: "", sampai: "" });
  const [dateError, setDateError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const params = new URLSearchParams({ limit: "20", page: String(page) });
    if (appliedDateRange.dari) params.set("dari", appliedDateRange.dari);
    if (appliedDateRange.sampai) params.set("sampai", appliedDateRange.sampai);
    if (query.trim()) params.set("q", query.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    safeFetch(`${API_BASE_URL}/admin/transaksi?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat transaksi"));
        return res.json();
      })
      .then((data: {
        items: Array<{
          id_pesanan: number;
          kode_pengambilan: string;
          waktu_pesan: string;
          nama_pembeli: string;
          nama_organisasi: string;
          total_nominal: number;
          status_pesanan: string;
          metode_bayar: string;
        }>;
        summary: { gmv_hari_ini: number; gmv_rentang: number; pending_count: number; completed_count: number; total_count: number };
        total?: number;
      }) => {
        if (!active) return;
        setLoadError("");
        setTxRows(
          data.items.map((t) => [
            `#${t.id_pesanan} (${t.kode_pengambilan})`,
            t.nama_pembeli,
            t.nama_organisasi,
            new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(t.waktu_pesan)),
            idr(Number(t.total_nominal)),
            t.status_pesanan,
          ])
        );
        setTotal(data.total ?? data.items.length);
        if (data.summary) setSummary(data.summary);
      })
      .catch((err: Error) => {
        if (active) {
          setTxRows([]);
          setTotal(0);
          setLoadError(err.message || "Gagal memuat transaksi.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, appliedDateRange, query, statusFilter, page]);

  const completionRate = summary.total_count > 0 ? `${((summary.completed_count / summary.total_count) * 100).toFixed(1).replace(".", ",")}%` : "0%";
  return (
    <section>
      <div>
        <h1 className="font-[Poppins] text-2xl font-semibold">Transaksi platform</h1>
        <p className="mt-2 text-sm text-text-muted">Rekonsiliasi pembayaran dan pengambilan pesanan.</p>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <Metric label={appliedDateRange.dari || appliedDateRange.sampai ? "GMV pada periode" : "GMV hari ini"} value={loading ? "..." : idr(Number(appliedDateRange.dari || appliedDateRange.sampai ? summary.gmv_rentang : summary.gmv_hari_ini))} />
        <Metric label="Total transaksi" value={loading ? "..." : fmtNum(summary.total_count)} />
        <Metric label="Pembayaran pending" value={loading ? "..." : fmtNum(summary.pending_count)} />
        <Metric label="Rasio selesai" value={loading ? "..." : completionRate} note="Semua data" />
      </div>
      <Card className="mt-6" padding="none">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
          <input
            value={query}
            onChange={(e) => {
              setLoading(true);
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari ID pesanan, pembeli, atau organisasi"
            className="h-9 flex-1 min-w-[200px] rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
          />
          <select
            aria-label="Filter status transaksi"
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
          >
            <option value="ALL">Status: Semua</option>
            <option value="PENDING">PENDING</option>
            <option value="PAID">PAID</option>
            <option value="READY_TO_PICKUP">READY_TO_PICKUP</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <label className="text-[11px] font-semibold text-text-secondary">
            Dari<input type="date" value={dateRange.dari} onChange={(e) => setDateRange((range) => ({ ...range, dari: e.target.value }))} className="ml-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
          </label>
          <label className="text-[11px] font-semibold text-text-secondary">
            Sampai<input type="date" value={dateRange.sampai} onChange={(e) => setDateRange((range) => ({ ...range, sampai: e.target.value }))} className="ml-1 h-9 rounded-[10px] border border-border bg-surface px-2 text-xs font-normal" />
          </label>
          <Button size="sm" onClick={() => {
            if (dateRange.dari && dateRange.sampai && dateRange.dari > dateRange.sampai) {
              setDateError("Tanggal dari tidak boleh melewati tanggal sampai.");
              return;
            }
            setDateError("");
            setLoading(true);
            setPage(1);
            setAppliedDateRange({ ...dateRange });
          }} disabled={loading}>Terapkan tanggal</Button>
          <ExportButtons
            size="sm"
            disabled={!txRows.length}
            onExportCsv={() => exportToCsv("transaksi-platform", ["ID Pesanan", "Pembeli", "Organisasi", "Waktu Pesan", "Total", "Status"], txRows)}
            onExportXlsx={() => exportToXlsx("transaksi-platform", [{ name: "Transaksi", headers: ["ID Pesanan", "Pembeli", "Organisasi", "Waktu Pesan", "Total", "Status"], rows: txRows }])}
          />
        </div>
        {dateError && <p role="alert" className="border-b border-border px-4 py-2 text-xs font-medium text-terracotta-text">{dateError}</p>}
        {loadError && <p role="alert" className="border-b border-border px-4 py-2 text-xs font-medium text-terracotta-text">{loadError}</p>}
        <Table
          headings={["ID pesanan", "Pembeli", "Organisasi", "Waktu pesan", "Total", "Status"]}
          rows={txRows}
          page={page}
          total={total}
          onPageChange={(nextPage) => {
            setLoading(true);
            setPage(nextPage);
          }}
          actions={(row) => (
            <Button size="xs" variant="secondary" onClick={() => setSelected(row)}>
              Detail
            </Button>
          )}
        />
      </Card>
      <Card className="mt-6 bg-brand-container">
        <strong className="font-[Poppins]">Rekonsiliasi pembayaran</strong>
        <p className="mt-1 text-sm text-text-secondary">Total pembayaran termasuk biaya layanan Rp1.000 per transaksi.</p>
      </Card>
      {selected && (
        <Overlay
          title="Detail transaksi"
          subtitle="Rekonsiliasi pembayaran & pengambilan"
          onClose={() => setSelected(null)}
          footer={
            <Button fullWidth onClick={() => setSelected(null)}>
              Tutup transaksi
            </Button>
          }
        >
          <p className="font-[Poppins] text-lg font-semibold">#DG-2026-{selected[0].replace("DG-", "")}</p>
          <p className="font-semibold">{selected[1]}</p>
          <p>{selected[2]}</p>
          <p className="font-[Poppins] text-2xl font-semibold">{selected[4]}</p>
          <Badge variant="success">{selected[5] === "COMPLETED" ? "APPROVED" : selected[5]}</Badge>
          <ContextNote>Total pembayaran sudah termasuk biaya layanan Rp1.000.</ContextNote>
        </Overlay>
      )}
    </section>
  );
}
export function AdminSettingsPage() {
  const { token } = useAuth();
  const [modal, setModal] = useState<"saved" | "qris" | null>(null);
  const [namaKampus, setNamaKampus] = useState("UPN Veteran Jawa Timur");
  const [biayaLayanan, setBiayaLayanan] = useState("1000");
  const [jamMulai, setJamMulai] = useState("10:00");
  const [jamSelesai, setJamSelesai] = useState("15:00");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!token) return;
    safeFetch(`${API_BASE_URL}/admin/pengaturan`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.nama_kampus) setNamaKampus(data.nama_kampus);
        if (data.biaya_layanan != null) setBiayaLayanan(String(data.biaya_layanan));
        if (data.jam_mulai_pickup) setJamMulai(data.jam_mulai_pickup);
        if (data.jam_selesai_pickup) setJamSelesai(data.jam_selesai_pickup);
      })
      .catch(() => {});
  }, [token]);

  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    setSaveError("");
    try {
      const res = await safeFetch(`${API_BASE_URL}/admin/pengaturan`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nama_kampus: namaKampus,
          biaya_layanan: Number(biayaLayanan) || 0,
          jam_mulai_pickup: jamMulai,
          jam_selesai_pickup: jamSelesai,
        }),
      });
      if (!res.ok) {
        setSaveError(await readJsonError(res, "Gagal menyimpan pengaturan"));
        return;
      }
      setModal("saved");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section>
      <div className="flex flex-wrap justify-between gap-4">
        <div>
          <h1 className="font-[Poppins] text-2xl font-semibold">Pengaturan platform</h1>
          <p className="mt-2 text-sm text-text-muted">Kebijakan operasional DanusGo di lingkungan kampus.</p>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Menyimpan..." : "Simpan perubahan"}
        </Button>
      </div>
      {saveError && (
        <p role="alert" className="mt-4 rounded-xl border border-terracotta/30 bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
          {saveError}
        </p>
      )}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="font-[Poppins] text-xl font-semibold">Identitas kampus</h2>
          <label className="mt-5 block text-sm font-semibold">
            Nama kampus
            <input value={namaKampus} onChange={(e) => setNamaKampus(e.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-border px-4 font-normal" />
          </label>
          <label className="mt-4 block text-sm font-semibold">
            Biaya layanan / transaksi (Rp)
            <input type="number" value={biayaLayanan} onChange={(e) => setBiayaLayanan(e.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-border px-4 font-normal" />
          </label>
          <h3 className="mt-6 font-[Poppins] font-semibold">Pembayaran & biaya</h3>
          <Button variant="secondary" fullWidth className="mt-3" onClick={() => setModal("qris")}>
            QRIS · Pengaturan pembayaran
          </Button>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="font-[Poppins] text-xl font-semibold">Operasional pickup</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold">
                Mulai
                <input value={jamMulai} onChange={(e) => setJamMulai(e.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
              <label className="text-xs font-semibold">
                Selesai
                <input value={jamSelesai} onChange={(e) => setJamSelesai(e.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold">
                Durasi slot
                <input defaultValue="30 menit" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
              <label className="text-xs font-semibold">
                Kapasitas / slot
                <input defaultValue="40 pesanan" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
            </div>
          </Card>
          <Card className="bg-brand-container">
            <h2 className="font-[Poppins] font-semibold">Verifikasi organisasi</h2>
            <p className="mt-2 text-sm text-text-secondary">SK kepengurusan dan proposal wajib diperiksa sebelum disetujui.</p>
            <Button variant="secondary" fullWidth className="mt-5">
              ✓ Persetujuan admin wajib
            </Button>
          </Card>
          <Card>
            <h2 className="font-[Poppins] font-semibold">Lindungi data mahasiswa.</h2>
            <p className="mt-2 text-sm text-text-muted">Akses transaksi hanya untuk admin berwenang. Setiap perubahan kebijakan tercatat di audit aktivitas.</p>
          </Card>
        </div>
      </div>
      {modal === "saved" && (
        <Overlay
          title="Pengaturan tersimpan ✓"
          subtitle="Contoh konfirmasi pengaturan platform."
          onClose={() => setModal(null)}
          footer={
            <Button fullWidth onClick={() => setModal(null)}>
              Kembali ke pengaturan
            </Button>
          }
        >
          <ContextNote>Mode prototipe memperlihatkan alur penyimpanan. Kebijakan produksi tidak diubah.</ContextNote>
        </Overlay>
      )}
      {modal === "qris" && (
        <Overlay
          title="QRIS aktif"
          subtitle="Metode pembayaran platform"
          onClose={() => setModal(null)}
          footer={
            <Button fullWidth onClick={() => setModal(null)}>
              Selesai
            </Button>
          }
        >
          <Badge variant="success">OPEN</Badge>
          <p>Biaya layanan: Rp1.000 / transaksi</p>
          <p>Batas pembayaran: 15 menit</p>
        </Overlay>
      )}
    </section>
  );
}
