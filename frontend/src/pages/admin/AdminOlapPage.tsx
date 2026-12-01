import { Fragment, useCallback, useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { getOlapData, getHeatmapData, getFakultasData } from "../../services/olapService";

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
  const { token } = useAuth();

  const [data, setData] = useState<OlapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heatmapData, setHeatmapData] = useState<HeatmapDataRow[]>([]);
  const [heatmapLoading, setHeatmapLoading] = useState(true);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);

  const [fakultas, setFakultas] = useState<Fakultas[]>([]);

  const [filters, setFilters] = useState<OlapParams>({
    group_by: "fakultas",
    rollup: false,
    cube: false,
    id_fakultas: undefined,
  });

  const [appliedFilters, setAppliedFilters] = useState<OlapParams>({
    group_by: "fakultas",
    rollup: false,
    cube: false,
    id_fakultas: undefined,
  });

  const fetchOlap = useCallback(async () => {
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan login kembali.");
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
  }, [token, appliedFilters]);

  const fetchHeatmap = useCallback(async () => {
    if (!token) {
      setHeatmapError("Sesi login tidak ditemukan.");
      setHeatmapLoading(false);
      return;
    }

    try {
      setHeatmapLoading(true);
      setHeatmapError(null);

      const result = await getHeatmapData(token, {
        id_fakultas: appliedFilters.id_fakultas,
      });
      setHeatmapData(result.data);
    } catch (err) {
      setHeatmapError(err instanceof Error ? err.message : "Gagal mengambil data Heatmap.");
    } finally {
      setHeatmapLoading(false);
    }
  }, [token, appliedFilters.id_fakultas]);
  const fetchFakultas = useCallback(async () => {
    if (!token) {
      return;
    }

    try {
      const result = await getFakultasData(token);
      setFakultas(result);
    } catch (err) {
      console.error("Gagal mengambil daftar fakultas:", err);
    }
  }, [token]);

  useEffect(() => {
    fetchFakultas();
  }, [fetchFakultas]);

  useEffect(() => {
    fetchHeatmap();
  }, [fetchHeatmap]);

  useEffect(() => {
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
  const summary = data?.ringkasan;

  const chartRows = [
    {
      label: "Omzet",
      value: summary?.total_omzet ?? 0,
      color: "bg-blue-500",
    },
    {
      label: "Modal",
      value: summary?.total_modal ?? 0,
      color: "bg-amber-500",
    },
    {
      label: "Laba Bersih",
      value: summary?.laba ?? 0,
      color: "bg-green-500",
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
          <h1 className="text-2xl font-bold text-gray-900">Dashboard OLAP</h1>
          <p className="mt-2 text-sm text-gray-500">Analisis data Campus Danusan & Food Tracking Hub.</p>
        </div>

        <button onClick={fetchOlap} disabled={loading} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          {loading ? "Memuat..." : "Muat Ulang"}
        </button>
      </div>

      {/* Filter OLAP */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5">
          <h2 className="font-semibold text-gray-900">Filter Analisis OLAP</h2>
          <p className="mt-1 text-sm text-gray-500">Atur dimensi dan metode agregasi data.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="group_by" className="mb-2 block text-sm font-medium text-gray-700">
              Kelompokkan Berdasarkan
            </label>

            <select
              id="group_by"
              value={filters.group_by}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  group_by: event.target.value as DimensionKey,
                }))
              }
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {dimensions.map((dimension) => (
                <option key={dimension.value} value={dimension.value}>
                  {dimension.label}
                </option>
              ))}
            </select>

            <div>
              <label htmlFor="filter_fakultas" className="mb-2 block text-sm font-medium text-gray-700">
                Filter Fakultas
              </label>

              <select
                id="filter_fakultas"
                value={filters.id_fakultas ?? ""}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    id_fakultas: event.target.value === "" ? undefined : Number(event.target.value),
                  }))
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Semua Fakultas</option>

                {fakultas.map((item) => (
                  <option key={item.id_fakultas} value={item.id_fakultas}>
                    {item.nama_fakultas}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="mb-2 block text-sm font-medium text-gray-700">Metode Agregasi</p>

            <div className="flex flex-wrap gap-5 rounded-lg border border-gray-200 px-3 py-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={filters.rollup}
                  onChange={(event) =>
                    setFilters((current) => ({
                      ...current,
                      rollup: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                />
                ROLLUP
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={filters.cube}
                  onChange={(event) =>
                    setFilters((current) => ({
                      ...current,
                      cube: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                />
                CUBE
              </label>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button onClick={() => setAppliedFilters({ ...filters })} disabled={loading} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            Terapkan Filter
          </button>

          <button
            onClick={() => {
              const defaults: OlapParams = {
                group_by: "fakultas",
                rollup: false,
                cube: false,
                id_fakultas: undefined,
              };

              setFilters(defaults);
              setAppliedFilters(defaults);
            }}
            disabled={loading}
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={fetchOlap} className="mt-2 text-sm font-semibold text-red-700 underline">
            Coba lagi
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">{card.label}</p>
            <p className="mt-3 text-xl font-bold text-gray-900">{loading ? "Memuat..." : card.value}</p>
          </div>
        ))}
      </div>

      {/* Grafik */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-6">
          <h2 className="font-semibold text-gray-900">Grafik Analisis Penjualan</h2>
          <p className="mt-1 text-sm text-gray-500">Perbandingan omzet, modal, dan laba bersih.</p>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Memuat grafik...</p>
        ) : !error && summary ? (
          <div className="space-y-6">
            {chartRows.map((item) => {
              const percentage = (item.value / maxChartValue) * 100;

              return (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-gray-700">{item.label}</span>
                    <span className="text-sm font-semibold text-gray-900">{formatRupiah(item.value)}</span>
                  </div>

                  <div className="h-4 overflow-hidden rounded-full bg-gray-100">
                    <div className={`h-full rounded-full transition-all duration-500 ${item.color}`} style={{ width: `${percentage}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="mt-6 border-t border-gray-100 pt-4">
          <p className="text-xs text-gray-500">Sumber: Data agregasi OLAP dari backend DanusGo.</p>
        </div>
      </div>

      {/* Heatmap Jam Sibuk */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5">
          <h2 className="font-semibold text-gray-900">Heatmap Jam Sibuk Kampus</h2>
          <p className="mt-1 text-sm text-gray-500">Distribusi kuantitas penjualan berdasarkan jam dan fakultas.</p>
        </div>

        {heatmapLoading ? (
          <p className="text-sm text-gray-500">Memuat data Heatmap...</p>
        ) : heatmapError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-sm text-red-700">{heatmapError}</p>
            <button onClick={fetchHeatmap} className="mt-2 text-sm font-semibold text-red-700 underline">
              Coba lagi
            </button>
          </div>
        ) : heatmapData.length === 0 ? (
          <p className="text-sm text-gray-500">Belum ada data Heatmap untuk ditampilkan.</p>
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
                  <div className="flex items-center text-xs font-semibold text-gray-500">Jam</div>

                  {heatmapFaculties.map((faculty) => (
                    <div key={faculty} className="truncate text-center text-xs font-semibold text-gray-600" title={faculty}>
                      {faculty}
                    </div>
                  ))}

                  {heatmapHours.map((hour) => (
                    <Fragment key={hour}>
                      <div key={`hour-${hour}`} className="flex items-center text-sm font-medium text-gray-700">
                        {String(hour).padStart(2, "0")}:00
                      </div>

                      {heatmapFaculties.map((faculty) => {
                        const cell = heatmapData.find((item) => item.jam === hour && item.fakultas === faculty);

                        const quantity = cell?.kuantitas ?? 0;

                        return (
                          <div
                            key={`${hour}-${faculty}`}
                            title={`${faculty}, ${hour}:00 — Kuantitas: ${quantity}, Omzet: ${formatRupiah(cell?.omzet ?? 0)}`}
                            className={`flex h-12 flex-col items-center justify-center rounded-lg ${getHeatmapColor(quantity)}`}
                          >
                            <span className="text-sm font-bold text-gray-900">{formatNumber(quantity)}</span>
                            <span className="text-[10px] text-gray-700">unit</span>
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
              <span className="text-xs text-gray-500">Intensitas penjualan:</span>
              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-gray-100" />
                <span className="text-xs text-gray-500">0</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-100" />
                <span className="text-xs text-gray-500">Rendah</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-300" />
                <span className="text-xs text-gray-500">Sedang</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-500" />
                <span className="text-xs text-gray-500">Tinggi</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="h-4 w-4 rounded bg-emerald-700" />
                <span className="text-xs text-gray-500">Tertinggi</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Tabel OLAP */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 px-5 py-4">
          <h2 className="font-semibold text-gray-900">Data OLAP Berdasarkan {selectedDimension?.label}</h2>
          <p className="mt-1 text-sm text-gray-500">
            Pengelompokan: {selectedDimension?.label}
            {" · "}
            ROLLUP: {appliedFilters.rollup ? "Aktif" : "Nonaktif"}
            {" · "}
            CUBE: {appliedFilters.cube ? "Aktif" : "Nonaktif"}
          </p>
        </div>

        {loading ? (
          <p className="p-5 text-sm text-gray-500">Sedang mengambil data dari server...</p>
        ) : !error && data?.data.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">Belum ada data untuk ditampilkan.</p>
        ) : !error && data ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">{selectedDimension?.label ?? "Dimensi"}</th>
                  <th className="px-5 py-3 font-semibold">Kuantitas</th>
                  <th className="px-5 py-3 font-semibold">Omzet</th>
                  <th className="px-5 py-3 font-semibold">Modal</th>
                  <th className="px-5 py-3 font-semibold">Laba</th>
                  <th className="px-5 py-3 font-semibold">Transaksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {data.data.map((row, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-5 py-4 font-medium text-gray-900">{getDimensionValue(row, appliedFilters.group_by)}</td>
                    <td className="px-5 py-4 text-gray-600">{formatNumber(row.kuantitas)}</td>
                    <td className="px-5 py-4 text-gray-600">{formatRupiah(row.omzet)}</td>
                    <td className="px-5 py-4 text-gray-600">{formatRupiah(row.modal)}</td>
                    <td className="px-5 py-4 font-medium text-green-700">{formatRupiah(row.laba)}</td>
                    <td className="px-5 py-4 text-gray-600">{formatNumber(row.jumlah_transaksi)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default AdminOlapPage;
