import { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";

type Scenario = "radar_harian" | "riwayat_pesanan" | "omzet_bulanan" | "join_filter" | "sargability_buruk" | "sargability_baik";
type Mode = "tanpa_indeks" | "dengan_indeks";
interface BenchmarkResult { skenario: Scenario; mode: Mode; waktu_ms: number; plan: string[]; catatan?: string }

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
  const [scenario, setScenario] = useState<Scenario>("radar_harian");
  const [mode, setMode] = useState<Mode>("dengan_indeks");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BenchmarkResult | null>(null);


  async function runBenchmark() {
    if (!token) { setError("Sesi admin tidak ditemukan. Silakan login kembali."); return; }
    setLoading(true); setError(null); setResult(null);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/benchmark`, { method: "POST", headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ skenario: scenario, mode }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message ?? `Benchmark gagal (${response.status})`);
      setResult(body as BenchmarkResult);
    } catch (err) { setError(err instanceof Error ? err.message : "Benchmark gagal dijalankan."); }
    finally { setLoading(false); }
  }

  return (
    <section className="space-y-5">
      <div><h1 className="text-2xl font-bold text-gray-900">Bukti Performa</h1><p className="mt-2 text-sm text-gray-500">Jalankan skenario benchmark query database dan lihat waktu eksekusi serta query plan dari backend.</p></div>
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium text-gray-700">Skenario
            <select value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)} className="mt-1 block w-full rounded-lg border border-gray-300 p-2.5 text-sm">
              {scenarios.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-gray-700">Mode query
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="mt-1 block w-full rounded-lg border border-gray-300 p-2.5 text-sm"><option value="dengan_indeks">Dengan indeks</option><option value="tanpa_indeks">Tanpa indeks (scan indeks dinonaktifkan)</option></select>
          </label>
        </div>
        <button type="button" onClick={() => void runBenchmark()} disabled={loading} className="mt-5 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{loading ? "Menjalankan benchmark..." : "Jalankan benchmark"}</button>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </div>
      {result && <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold text-gray-900">Hasil: {scenarios.find((item) => item.value === result.skenario)?.label ?? result.skenario}</h2><span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800">{result.waktu_ms.toLocaleString("id-ID", { maximumFractionDigits: 3 })} ms</span></div>
        <p className="mt-2 text-sm text-gray-500">Mode: {result.mode}</p>
        {result.catatan && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{result.catatan}</p>}
        <h3 className="mt-4 text-sm font-semibold text-gray-700">Query plan</h3><pre className="mt-2 max-h-[420px] overflow-auto rounded-xl bg-gray-950 p-4 text-xs leading-5 text-gray-100">{(result.plan ?? []).join("\n") || "Query plan tidak tersedia."}</pre>
      </div>}
    </section>
  );
}
