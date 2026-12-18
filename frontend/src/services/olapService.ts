import type { OlapResponse, HeatmapResponse, Fakultas } from "../types/olap";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

async function apiGet<T>(endpoint: string, token: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);

    throw new Error(errorData?.error?.message ?? `Request gagal: ${response.status}`);
  }

  return response.json();
}

export async function getFakultasData(token: string): Promise<Fakultas[]> {
  return apiGet<Fakultas[]>("/master/fakultas", token);
}

export async function getOlapData(
  token: string,
  params?: {
    group_by?: string;
    rollup?: boolean;
    cube?: boolean;
    kategori?: string;
    jam_dari?: number;
    jam_sampai?: number;
    id_fakultas?: number;
    dari?: string;
    sampai?: string;
  },
): Promise<OlapResponse> {
  const query = new URLSearchParams();

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        query.set(key, String(value));
      }
    });
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";

  return apiGet<OlapResponse>(`/admin/olap${suffix}`, token);
}

export async function getHeatmapData(
  token: string,
  params?: {
    kategori?: string;
    jam_dari?: number;
    jam_sampai?: number;
    id_fakultas?: number;
    dari?: string;
    sampai?: string;
  },
): Promise<HeatmapResponse> {
  const query = new URLSearchParams();

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        query.set(key, String(value));
      }
    });
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";

  return apiGet<HeatmapResponse>(`/admin/olap/heatmap${suffix}`, token);
}

export interface EtlRunResult {
  fakta_baris?: number;
  fakta_omzet?: number;
  fakta_laba?: number;
  durasi_total?: number;
  jumlah_baris?: number;
  jumlah_baris_dimuat?: number;
  durasi_ms?: number;
  durasi_detik?: number;
  message?: string;
}

export async function runManualEtl(token: string): Promise<EtlRunResult> {
  const response = await fetch(`${API_BASE_URL}/admin/etl/run`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? `ETL gagal (${response.status})`);
  return body as EtlRunResult;
}
