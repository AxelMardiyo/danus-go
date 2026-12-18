const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export interface SellerApplication {
  id_pengajuan: number;
  id_mahasiswa: number;
  id_organisasi: number;
  nim: string;
  nama: string;
  nama_prodi: string;
  nama_organisasi: string;
  alasan: string;
  bukti_url: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  catatan_admin?: string | null;
  diajukan_pada?: string;
}

export interface AdminPaginated<T> {
  data: T[];
  page: number;
  total: number;
}

async function adminRequest<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? `Request admin gagal (${response.status})`);
  return body as T;
}

export function getSellerApplications(token: string, status: SellerApplication["status"] | "ALL" = "PENDING", page = 1, limit = 20, q = "", dateRange: { dari?: string; sampai?: string } = {}) {
  const params = new URLSearchParams({ status, page: String(page), limit: String(limit) });
  if (q.trim()) params.set("q", q.trim());
  if (dateRange.dari) params.set("dari", dateRange.dari);
  if (dateRange.sampai) params.set("sampai", dateRange.sampai);
  return adminRequest<AdminPaginated<SellerApplication>>(`/admin/pengajuan-seller?${params}`, token);
}

export function approveSellerApplication(token: string, idPengajuan: number) {
  return adminRequest(`/admin/pengajuan-seller/${idPengajuan}/setujui`, token, { method: "POST" });
}

export function rejectSellerApplication(token: string, idPengajuan: number, catatanAdmin: string) {
  return adminRequest(`/admin/pengajuan-seller/${idPengajuan}/tolak`, token, { method: "POST", body: JSON.stringify({ catatan_admin: catatanAdmin }) });
}
