import Select from "../../components/ui/Select";
import Checkbox from "../../components/ui/Checkbox";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { Fragment, useCallback, useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { getOlapData, getHeatmapData, getFakultasData, runManualEtl, type EtlRunResult } from "../../services/olapService";

import type { OlapDataRow, OlapResponse, HeatmapDataRow, Fakultas } from "../../types/olap";

const formatRupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const formatNumber = (value: number) => new Intl.NumberFormat("id-ID").format(value);

const dimensions = [
  { value: "universitas", label: "Universitas" },
  { value: "fakultas", label: "Fakultas" },
  { value: "organisasi", label: "Organisasi" },
  { value: "kategori", label: "Kategori" },
  { value: "produk", label: "Produk" },
  { value: "hari", label: "Hari" },
  { value: "bulan", label: "Bulan" },
  { value: "kuartal", label: "Kuartal" },
  { value: "tahun", label: "Tahun" },
] as const;

type DimensionKey = (typeof dimensions)[number]["value"];

interface OlapParams {
  group_by: DimensionKey;
  rollup: boolean;
  cube: boolean;
  id_fakultas?: number;
  kategori?: string;
  jam_dari?: number;
  jam_sampai?: number;
}

function getDimensionValue(row: OlapDataRow, dimension: DimensionKey): string {
  if (dimension === "bulan") {
    return `${row.bulan ?? "-"} / ${row.tahun ?? "-"}`;
  }

  if (dimension === "kuartal") {
    return `Q${row.kuartal ?? "-"} / ${row.tahun ?? "-"}`;
  }

  if (dimension === "tahun") {
    return row.tahun == null ? "Total / Subtotal" : String(row.tahun);
  }

  if (dimension === "hari") {
    return row.tanggal ?? "Total / Subtotal";
  }

  const value = row[dimension];

  return value == null || value === "" ? "Total / Subtotal" : String(value);
}

function AdminOlapPage() {
  const { token, isLoading: authLoading } = useAuth();

  const [data, setData] = useState<OlapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [heatmapData, setHeatmapData] = useState<HeatmapDataRow[]>([]);
  const [heatmapLoading, setHeatmapLoading] = useState(true);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);

  const [fakultas, setFakultas] = useState<Fakultas[]>([]);
  const [etlLoading, setEtlLoading] = useState(false);
  const [etlError, setEtlError] = useState<string | null>(null);
  const [etlResult, setEtlResult] = useState<EtlRunResult | null>(null);

  const [filters, setFilters] = useState<OlapParams>({
    group_by: "fakultas",
    rollup: false,
    cube: false,
    id_fakultas: undefined, kategori: undefined, jam_dari: undefined, jam_sampai: undefined,
  });

  const [appliedFilters, setAppliedFilters] = useState<OlapParams>({
    group_by: "fakultas",
    rollup: false,
    cube: false,
    id_fakultas: undefined, kategori: undefined, jam_dari: undefined, jam_sampai: undefined,
  });

  // Mengambil data OLAP setelah autentikasi selesai.
  const fetchOlap = useCallback(async () => {
    if (authLoading) return;

    if (!token) {
      // Token belum tersedia: bersihkan error lama dan hentikan loading.
      // Saat token masuk dari AuthContext, callback ini akan berjalan ulang.
      setError(null);
      setData(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const result = await getOlapData(token, appliedFilters);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengambil data OLAP dari server.");
    } finally {
      setLoading(false);
    }
  }, [token, appliedFilters, authLoading]);

  // Mengambil data Heatmap setelah autentikasi selesai.
  const fetchHeatmap = useCallback(async () => {
    if (authLoading) return;

    if (!token) {
      // Jangan mempertahankan error sesi dari render sebelumnya.
      setHeatmapError(null);
      setHeatmapData([]);
      setHeatmapLoading(false);
      return;
    }

    try {
      setHeatmapLoading(true);
      setHeatmapError(null);

      const result = await getHeatmapData(token, {
        id_fakultas: appliedFilters.id_fakultas, kategori: appliedFilters.kategori, jam_dari: appliedFilters.jam_dari, jam_sampai: appliedFilters.jam_sampai,
      });

      setHeatmapData(result.data);
    } catch (err) {
      setHeatmapError(err instanceof Error ? err.message : "Gagal mengambil data Heatmap.");
    } finally {
      setHeatmapLoading(false);
    }
  }, [token, appliedFilters.id_fakultas, appliedFilters.kategori, appliedFilters.jam_dari, appliedFilters.jam_sampai, authLoading]);

  // Mengambil daftar Fakultas setelah autentikasi selesai.
  const fetchFakultas = useCallback(async () => {
    if (authLoading || !token) return;

    try {
      const result = await getFakultasData(token);
      setFakultas(result);
    } catch (err) {
      console.error("Gagal mengambil daftar fakultas:", err);
    }
  }, [token, authLoading]);

  // Menjalankan pengambilan data Fakultas.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchFakultas();
  }, [fetchFakultas]);

  // Menjalankan pengambilan data Heatmap.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchHeatmap();
  }, [fetchHeatmap]);

  // Menjalankan pengambilan data OLAP.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchOlap();
  }, [fetchOlap]);

  const heatmapHours = [...new Set(heatmapData.map((item) => item.jam))].sort((a, b) => a - b);

  const heatmapFaculties = [...new Set(heatmapData.map((item) => item.fakultas))].sort();

  const maxHeatmapQuantity = Math.max(...heatmapData.map((item) => item.kuantitas), 1);

  const getHeatmapColor = (quantity: number) => {
    if (quantity === 0) return "bg-gray-100";
    if (quantity / maxHeatmapQuantity <= 0.25) return "bg-emerald-100";
    if (quantity / maxHeatmapQuantity <= 0.5) return "bg-emerald-300";
    if (quantity / maxHeatmapQuantity <= 0.75) return "bg-emerald-500";
    return "bg-emerald-700";
  };

  const sessionMissing = !authLoading && !token;

  const summary = data?.ringkasan;

  const chartRows = [
    {
      label: "Omzet",
      value: summary?.total_omzet ?? 0,
      color: "bg-brand",
    },
    {
      label: "Modal",
      value: summary?.total_modal ?? 0,
      color: "bg-mustard",
    },
    {
      label: "Laba Bersih",
      value: summary?.laba ?? 0,
      color: "bg-terracotta",
    },
  ];

  const maxChartValue = Math.max(...chartRows.map((item) => item.value), 1);

  const cards = [
    {
      label: "Kuantitas Terjual",
      value: summary ? formatNumber(summary.kuantitas) : "-",
    },
    {
      label: "Total Omzet",
      value: summary ? formatRupiah(summary.total_omzet) : "-",
    },
    {
      label: "Total Modal",
      value: summary ? formatRupiah(summary.total_modal) : "-",
    },
    {
      label: "Laba Bersih",
      value: summary ? formatRupiah(summary.laba) : "-",
    },
    {
      label: "Jumlah Transaksi",
      value: summary ? formatNumber(summary.jumlah_transaksi) : "-",
    },
  ];

  const selectedDimension = dimensions.find((item) => item.value === appliedFilters.group_by);

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Dashboard OLAP</h1>
          <p className="mt-2 text-sm text-text-muted">Analisis data Campus Danusan & Food Tracking Hub.</p>
        </div>

        <Button variant="outline" onClick={fetchOlap} disabled={loading || authLoading}>
          {loading ? "Memuat..." : "Muat Ulang"}
        </Button>
      </div>

      <Card padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-text-primary">ETL Data Warehouse</h2><p className="mt-1 text-sm text-text-muted">Jalankan pemuatan data COMPLETED secara manual ke skema dw sesuai FR-D05.</p></div>
          <Button variant="primary" onClick={async () => { if (!token) { setEtlError("Sesi admin tidak tersedia."); return; } setEtlLoading(true); setEtlError(null); setEtlResult(null); try { const result = await runManualEtl(token); setEtlResult(result); await Promise.all([fetchOlap(), fetchHeatmap()]); } catch (err) { setEtlError(err instanceof Error ? err.message : "ETL gagal dijalankan."); } finally { setEtlLoading(false); } }} disabled={etlLoading || authLoading || !token}>{etlLoading ? "Menjalankan ETL…" : "Jalankan ETL"}</Button>
        </div>
        {etlError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{etlError}</p>}
        {etlResult && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">ETL selesai. Jumlah baris: {etlResult.jumlah_baris_dimuat ?? etlResult.jumlah_baris ?? "—"}; durasi: {etlResult.durasi_ms != null ? `${etlResult.durasi_ms} ms` : etlResult.durasi_detik != null ? `${etlResult.durasi_detik} detik` : "—"}. {etlResult.message ?? "Dashboard dimuat ulang."}</p>}
      </Card>

      {/* Filter OLAP */}
      <Card padding="md">
        <div className="mb-5">
          <h2 className="font-semibold text-text-primary">Filter Analisis OLAP</h2>
          <p className="mt-1 text-sm text-text-muted">Atur dimensi dan metode agregasi data.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <Select
              id="group_by"
              label="Kelompokkan Berdasarkan"
              value={filters.group_by}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  group_by: event.target.value as DimensionKey,
                }))
              }
            >
              {dimensions.map((dimension) => (
                <option key={dimension.value} value={dimension.value}>
                  {dimension.label}
                </option>
              ))}
            </Select>

            <div>
              <Select
                id="filter_fakultas"
                label="Filter Fakultas"
                value={filters.id_fakultas ?? ""}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    id_fakultas: event.target.value === "" ? undefined : Number(event.target.value),
                  }))
                }
              >
                <option value="">Semua Fakultas</option>

                {fakultas.map((item) => (
                  <option key={item.id_fakultas} value={item.id_fakultas}>
                    {item.nama_fakultas}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <p className="mb-2 block text-sm font-medium text-text-secondary">Metode Agregasi</p>

            <div className="flex flex-wrap gap-5 rounded-lg border border-border px-3 py-3">
              <Checkbox
                label="ROLLUP"
                checked={filters.rollup}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    rollup: event.target.checked,
                    cube: event.target.checked ? false : current.cube,
                  }))
                }
              />

              <Checkbox
                label="CUBE"
                checked={filters.cube}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    cube: event.target.checked,
                    rollup: event.target.checked ? false : current.rollup,
                  }))
                }
              />
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div><Select id="filter_kategori" label="Slice kategori" value={filters.kategori ?? ""} onChange={(event) => setFilters((current) => ({ ...current, kategori: event.target.value || undefined }))}><option value="">Semua kategori</option><option value="MAKANAN_BERAT">Makanan berat</option><option value="SNACK">Snack</option><option value="MINUMAN">Minuman</option><option value="MERCHANDISE">Merchandise</option></Select></div>
          <label className="text-sm font-medium text-text-secondary">Jam dari (0–23)<input type="number" min="0" max="23" value={filters.jam_dari ?? ""} onChange={(e) => setFilters((current) => ({ ...current, jam_dari: e.target.value === "" ? undefined : Number(e.target.value) }))} className="mt-1 min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm"/></label>
          <label className="text-sm font-medium text-text-secondary">Jam sampai (0–23)<input type="number" min="0" max="23" value={filters.jam_sampai ?? ""} onChange={(e) => setFilters((current) => ({ ...current, jam_sampai: e.target.value === "" ? undefined : Number(e.target.value) }))} className="mt-1 min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm"/></label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={() => { if ((filters.jam_dari != null && (filters.jam_dari < 0 || filters.jam_dari > 23)) || (filters.jam_sampai != null && (filters.jam_sampai < 0 || filters.jam_sampai > 23)) || (filters.jam_dari != null && filters.jam_sampai != null && filters.jam_dari > filters.jam_sampai)) { setError("Rentang jam harus valid pada 0–23 dan jam dari tidak boleh melewati jam sampai."); return; } setAppliedFilters({ ...filters }); }} disabled={loading || authLoading}>
            Terapkan Filter
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              const defaults: OlapParams = {
                group_by: "fakultas",
                rollup: false,
                cube: false,
                id_fakultas: undefined, kategori: undefined, jam_dari: undefined, jam_sampai: undefined,
              };

              setFilters(defaults);
              setAppliedFilters(defaults);
            }}
            disabled={loading || authLoading}
          >
            Reset
          </Button>
        </div>
      </Card>

      {/* Status autentikasi — dipisahkan dari error respons API */}
      {sessionMissing && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-800">Sesi belum tersedia. Silakan login kembali untuk memuat data OLAP.</p>
        </div>
      )}

      {/* Error OLAP */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
          <Button variant="outline" size="sm" onClick={fetchOlap}>
            Coba lagi
          </Button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label} padding="lg">
            <p className="text-sm text-text-muted">{card.label}</p>
            <p className="mt-3 text-xl font-bold text-text-primary">{authLoading || loading ? "Memuat..." : card.value}</p>
          </Card>
        ))}
      </div>

      {/* Grafik */}
      <Card padding="md">
        <div className="mb-6">
          <h2 className="font-semibold text-text-primary">Grafik Analisis Penjualan</h2>
          <p className="mt-1 text-sm text-text-muted">Perbandingan omzet, modal, dan laba bersih.</p>
        </div>

        {authLoading || loading ? (
          <p className="text-sm text-text-muted">Memuat grafik...</p>
        ) : !error && summary ? (
          <div className="space-y-6">
            {chartRows.map((item) => {
              const percentage = (item.value / maxChartValue) * 100;

              return (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-text-secondary">{item.label}</span>
                    <span className="text-sm font-semibold text-text-primary">{formatRupiah(item.value)}</span>
                  </div>

                  <div className="h-4 overflow-hidden rounded-full bg-gray-100">
                    <div className={`h-full rounded-full transition-all duration-500 ${item.color}`} style={{ width: `${percentage}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="mt-6 border-t border-border pt-4">
          <p className="text-xs text-text-muted">Sumber: Data agregasi OLAP dari backend DanusGo.</p>
        </div>
      </Card>

      {/* Heatmap Jam Sibuk */}
      <Card padding="md">
        <div className="mb-5">
          <h2 className="font-semibold text-text-primary">Heatmap Jam Sibuk Kampus</h2>
          <p className="mt-1 text-sm text-text-muted">Distribusi kuantitas penjualan berdasarkan jam dan fakultas.</p>
        </div>

        {authLoading || heatmapLoading ? (
          <p className="text-sm text-text-muted">Memuat data Heatmap...</p>
        ) : heatmapError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-sm text-red-700">{heatmapError}</p>
            <Button variant="outline" size="sm" onClick={fetchHeatmap}>
              Coba lagi
            </Button>
          </div>
        ) : heatmapData.length === 0 ? (
          <p className="text-sm text-text-muted">Belum ada data Heatmap untuk ditampilkan.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <div className="min-w-max">
                <div
                  className="grid gap-2"
                  style={{
                    gridTemplateColumns: `70px repeat(${heatmapFaculties.length}, minmax(110px, 1fr))`,
                  }}
                >
                  <div className="flex items-center text-xs font-semibold text-text-muted">Jam</div>

                  {heatmapFaculties.map((faculty) => (
                    <div key={faculty} className="truncate text-center text-xs font-semibold text-text-secondary" title={faculty}>
                      {faculty}
                    </div>
                  ))}

                  {heatmapHours.map((hour) => (
                    <Fragment key={hour}>
                      <div className="flex items-center text-sm font-medium text-text-secondary">{String(hour).padStart(2, "0")}:00</div>

                      {heatmapFaculties.map((faculty) => {
                        const cell = heatmapData.find((item) => item.jam === hour && item.fakultas === faculty);

                        const quantity = cell?.kuantitas ?? 0;

                        return (
                          <div
                            key={`${hour}-${faculty}`}
                            title={`${faculty}, ${hour}:00 — Kuantitas: ${quantity}, Omzet: ${formatRupiah(cell?.omzet ?? 0)}`}
                            className={`flex h-12 flex-col items-center justify-center rounded-lg ${getHeatmapColor(quantity)}`}
                          >
                            <span className="text-sm font-bold text-text-primary">{formatNumber(quantity)}</span>
                            <span className="text-[10px] text-text-secondary">unit</span>
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <span className="text-xs text-text-muted">Intensitas penjualan:</span>

              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-gray-100" />
                <span className="text-xs text-text-muted">0</span>
              </div>

              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-100" />
                <span className="text-xs text-text-muted">Rendah</span>
              </div>

              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-300" />
                <span className="text-xs text-text-muted">Sedang</span>
              </div>

              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-500" />
                <span className="text-xs text-text-muted">Tinggi</span>
              </div>

              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-700" />
                <span className="text-xs text-text-muted">Tertinggi</span>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Tabel OLAP */}
      <Card padding="none">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold text-text-primary">Data OLAP Berdasarkan {selectedDimension?.label}</h2>

          <p className="mt-1 text-sm text-text-muted">
            Pengelompokan: {selectedDimension?.label}
            {" · "}
            ROLLUP: {appliedFilters.rollup ? "Aktif" : "Nonaktif"}
            {" · "}
            CUBE: {appliedFilters.cube ? "Aktif" : "Nonaktif"}
          </p>
        </div>

        {authLoading || loading ? (
          <p className="p-5 text-sm text-text-muted">Sedang mengambil data dari server...</p>
        ) : !error && data?.data.length === 0 ? (
          <p className="p-5 text-sm text-text-muted">Belum ada data untuk ditampilkan.</p>
        ) : !error && data ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-low text-text-secondary">
                <tr>
                  <th className="px-5 py-3 font-semibold">{selectedDimension?.label ?? "Dimensi"}</th>
                  <th className="px-5 py-3 font-semibold">Kuantitas</th>
                  <th className="px-5 py-3 font-semibold">Omzet</th>
                  <th className="px-5 py-3 font-semibold">Modal</th>
                  <th className="px-5 py-3 font-semibold">Laba</th>
                  <th className="px-5 py-3 font-semibold">Transaksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {data.data.map((row, index) => (
                  <tr key={index} className="hover:bg-surface-low">
                    <td className="px-5 py-4 font-medium text-text-primary">{getDimensionValue(row, appliedFilters.group_by)}</td>
                    <td className="px-5 py-4 text-text-secondary">{formatNumber(row.kuantitas)}</td>
                    <td className="px-5 py-4 text-text-secondary">{formatRupiah(row.omzet)}</td>
                    <td className="px-5 py-4 text-text-secondary">{formatRupiah(row.modal)}</td>
                    <td className="px-5 py-4 font-medium text-brand">{formatRupiah(row.laba)}</td>
                    <td className="px-5 py-4 text-text-secondary">{formatNumber(row.jumlah_transaksi)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>
    </section>
  );
}

export default AdminOlapPage;
