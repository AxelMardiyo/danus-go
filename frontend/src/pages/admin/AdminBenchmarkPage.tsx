import { useState } from "react";
import { NavLink } from "react-router-dom";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import ExportButtons from "../../components/ui/ExportButtons";
import Icon from "../../components/ui/Icon";
import Select from "../../components/ui/Select";
import { Skeleton, SkeletonCard } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toastContext";
import { useAuth } from "../../contexts/AuthContext";
import { exportToCsv, exportToXlsx } from "../../utils/exportData";

type Scenario = "radar_harian" | "riwayat_pesanan" | "omzet_bulanan" | "join_filter" | "sargability_buruk" | "sargability_baik";
type Mode = "tanpa_indeks" | "dengan_indeks";
interface BenchmarkResult {
  skenario: Scenario;
  mode: Mode;
  waktu_ms: number;
  plan: string[];
  catatan?: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
const scenarios: { value: Scenario; label: string }[] = [
  { value: "radar_harian", label: "Radar harian" },
  { value: "riwayat_pesanan", label: "Riwayat pesanan" },
  { value: "omzet_bulanan", label: "Omzet bulanan" },
  { value: "join_filter", label: "Join + filter spot" },
  { value: "sargability_buruk", label: "Sargability buruk" },
  { value: "sargability_baik", label: "Sargability baik" },
];

export default function AdminBenchmarkPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [scenario, setScenario] = useState<Scenario>("radar_harian");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [withIndexResult, setWithIndexResult] = useState<BenchmarkResult | null>(null);
  const [noIndexResult, setNoIndexResult] = useState<BenchmarkResult | null>(null);
  const [copiedMode, setCopiedMode] = useState<Mode | null>(null);

  async function runSingle(mode: Mode): Promise<BenchmarkResult> {
    const response = await fetch(`${API_BASE_URL}/admin/benchmark`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ skenario: scenario, mode }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(body?.error?.message ?? `Benchmark gagal (${response.status})`);
    }
    return body as BenchmarkResult;
  }

  async function runBenchmark() {
    if (!token) {
      setError("Sesi admin tidak ditemukan. Silakan login kembali.");
      return;
    }
    setLoading(true);
    setError(null);
    setCopiedMode(null);
    try {
      const withIdx = await runSingle("dengan_indeks");
      const noIdx = await runSingle("tanpa_indeks");
      setWithIndexResult(withIdx);
      setNoIndexResult(noIdx);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Benchmark gagal dijalankan.");
    } finally {
      setLoading(false);
    }
  }

  async function copyPlan(mode: Mode, plan: string[]) {
    const text = plan.join("\n");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      showToast("Query plan berhasil disalin.", "success");
    } catch {
      showToast("Gagal menyalin ke clipboard browser.", "error");
    }
  }

  const maxTime = Math.max(withIndexResult?.waktu_ms ?? 0, noIndexResult?.waktu_ms ?? 0, 0.001);
  const speedup =
    withIndexResult && noIndexResult && withIndexResult.waktu_ms > 0
      ? (noIndexResult.waktu_ms / withIndexResult.waktu_ms).toFixed(1)
      : null;

  return (
    <section className="space-y-6 text-text-primary">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-text-muted">Admin · Analitik</p>
          <h1 className="mt-1 font-[Poppins] text-2xl font-semibold text-brand">Bukti Performa</h1>
          <p className="mt-1 text-sm text-text-muted">Bandingkan eksekusi kueri PostgreSQL dengan indeks vs tanpa indeks beserta Query Plan EXPLAIN.</p>
        </div>

        <div className="inline-flex rounded-[10px] bg-surface-low p-1" role="tablist" aria-label="Sub-tab Analitik">
          <NavLink
            to="/admin/olap"
            className={({ isActive }) =>
              `flex h-7 items-center rounded-[7px] px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand ${
                isActive ? "bg-surface text-brand shadow-xs" : "text-text-muted hover:text-brand"
              }`
            }
          >
            Dashboard OLAP
          </NavLink>
          <NavLink
            to="/admin/benchmark"
            className={({ isActive }) =>
              `flex h-7 items-center rounded-[7px] px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand ${
                isActive ? "bg-surface text-brand shadow-xs" : "text-text-muted hover:text-brand"
              }`
            }
          >
            Bukti Performa
          </NavLink>
        </div>
      </div>

      <Card padding="lg">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <Select id="scenario" label="Skenario benchmark" value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)}>
            {scenarios.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
          <Button type="button" size="lg" onClick={() => void runBenchmark()} disabled={loading}>
            <Icon name="bolt" size={16} />
            <span>{loading ? "Menjalankan Benchmark…" : "Jalankan Benchmark"}</span>
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
            {error}
          </p>
        )}
      </Card>

      {loading && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
          <Skeleton className="h-24 w-full rounded-[20px]" />
        </div>
      )}

      {!withIndexResult && !noIndexResult && !loading && (
        <Card padding="lg" className="text-center">
          <p className="text-sm text-text-muted">Pilih skenario lalu tekan &ldquo;Jalankan Benchmark&rdquo; untuk melihat perbandingan performa.</p>
        </Card>
      )}

      {withIndexResult && noIndexResult && (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Card padding="md" className="border-brand-container">
              <Badge variant="success">Dengan Indeks</Badge>
              <p className="mt-3 text-xs text-text-muted">Execution Time</p>
              <p className="mt-1 font-[Poppins] text-2xl font-semibold text-sage-text">
                {withIndexResult.waktu_ms.toLocaleString("id-ID", { maximumFractionDigits: 3 })} ms
              </p>
              {withIndexResult.catatan && <p className="mt-2 text-xs text-text-muted">{withIndexResult.catatan}</p>}
            </Card>

            <Card padding="md" className="border-terracotta-container">
              <Badge variant="danger">Tanpa Indeks</Badge>
              <p className="mt-3 text-xs text-text-muted">Execution Time</p>
              <p className="mt-1 font-[Poppins] text-2xl font-semibold text-terracotta-text">
                {noIndexResult.waktu_ms.toLocaleString("id-ID", { maximumFractionDigits: 3 })} ms
              </p>
              {noIndexResult.catatan && <p className="mt-2 text-xs text-text-muted">{noIndexResult.catatan}</p>}
            </Card>
          </div>

          <Card padding="md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-[Poppins] text-base font-semibold text-brand">Perbandingan Waktu Eksekusi</h2>
              <div className="flex flex-wrap items-center gap-2">
                {speedup && <Badge variant="success">{speedup}× lebih cepat</Badge>}
                <ExportButtons
                  onExportCsv={() => {
                    const headers = ["Skenario", "Mode", "Waktu Eksekusi (ms)", "Speedup", "Catatan"];
                    const rows = [
                      [scenario, "dengan_indeks", withIndexResult.waktu_ms, speedup ? `${speedup}x` : "—", withIndexResult.catatan ?? ""],
                      [scenario, "tanpa_indeks", noIndexResult.waktu_ms, speedup ? `${speedup}x` : "—", noIndexResult.catatan ?? ""],
                    ];
                    exportToCsv(`benchmark-${scenario}`, headers, rows);
                  }}
                  onExportXlsx={() => {
                    const headers = ["Skenario", "Mode", "Waktu Eksekusi (ms)", "Speedup", "Catatan"];
                    const rows = [
                      [scenario, "dengan_indeks", withIndexResult.waktu_ms, speedup ? `${speedup}x` : "—", withIndexResult.catatan ?? ""],
                      [scenario, "tanpa_indeks", noIndexResult.waktu_ms, speedup ? `${speedup}x` : "—", noIndexResult.catatan ?? ""],
                    ];
                    exportToXlsx(`benchmark-${scenario}`, [
                      { name: "Ringkasan Benchmark", headers, rows },
                      {
                        name: "Query Plan",
                        headers: ["Mode", "Baris", "Plan"],
                        rows: [
                          ...(withIndexResult.plan ?? []).map((line, i) => ["dengan_indeks", i + 1, line]),
                          ...(noIndexResult.plan ?? []).map((line, i) => ["tanpa_indeks", i + 1, line]),
                        ],
                      },
                    ]);
                  }}
                />
              </div>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="w-28 shrink-0 font-semibold text-text-secondary">Dengan indeks</span>
                <div className="h-4 flex-1 overflow-hidden rounded-full bg-surface-low">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max((withIndexResult.waktu_ms / maxTime) * 100, 4)}%` }} />
                </div>
                <span className="w-20 text-right font-semibold">{withIndexResult.waktu_ms.toFixed(2)} ms</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-28 shrink-0 font-semibold text-text-secondary">Tanpa indeks</span>
                <div className="h-4 flex-1 overflow-hidden rounded-full bg-surface-low">
                  <div className="h-full rounded-full bg-terracotta" style={{ width: `${Math.max((noIndexResult.waktu_ms / maxTime) * 100, 4)}%` }} />
                </div>
                <span className="w-20 text-right font-semibold">{noIndexResult.waktu_ms.toFixed(2)} ms</span>
              </div>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {(
              [
                { label: "Query Plan · Dengan Indeks", mode: "dengan_indeks" as const, res: withIndexResult },
                { label: "Query Plan · Tanpa Indeks", mode: "tanpa_indeks" as const, res: noIndexResult },
              ]
            ).map((block) => (
              <div key={block.mode} className="rounded-[20px] bg-brand p-4 text-white">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{block.label}</h3>
                  <button
                    type="button"
                    onClick={() => void copyPlan(block.mode, block.res.plan ?? [])}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-white/15 px-2.5 text-xs font-semibold text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Icon name={copiedMode === block.mode ? "check" : "copy"} size={13} />
                    <span>{copiedMode === block.mode ? "Tersalin" : "Salin"}</span>
                  </button>
                </div>
                <pre className="max-h-[340px] overflow-auto rounded-xl bg-black/25 p-3 font-mono text-xs leading-5 text-brand-container">
                  {(block.res.plan ?? []).join("\n") || "Query plan tidak tersedia."}
                </pre>
              </div>
            ))}
          </div>

          {copiedMode && (
            <p role="status" className="rounded-xl bg-sage px-3 py-2 text-xs font-semibold text-brand">
              Query plan tersalin ke clipboard.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
