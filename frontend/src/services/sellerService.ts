const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

// Status pesanan sesuai backend
export type OrderStatus = "PENDING" | "PAID" | "READY_TO_PICKUP" | "COMPLETED" | "CANCELLED";

// Bentuk data antrean seller
export interface SellerOrder {
  id_pesanan: number;
  waktu_pesan: string;
  status_pesanan: OrderStatus;
  metode_bayar: string;
  kode_pengambilan: string;
  kedaluwarsa_pada: string | null;
  buyer_konfirmasi_bayar_pada?: string | null;
  id_sesi: number;
  nama_buyer: string;
  nim: string;
  tanggal_jualan: string;
  jam_mulai: string;
  jam_selesai: string;
  total_bayar: number;
  jumlah_item: number;
}

// Response pagination
export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  total: number;
  ringkasan?: { pending: number; paid: number; ready: number };
}

// Filter antrean seller
export interface SellerOrderParams {
  status_pesanan?: OrderStatus;
  id_sesi?: number;
  dari?: string;
  sampai?: string;
  q?: string;
  kode?: string;
  page?: number;
  limit?: number;
}

export interface SellerSessionDateRange {
  dari?: string;
  sampai?: string;
}

// Body aksi pesanan
export interface OrderAction {
  kode_pengambilan?: string;
  alasan?: string;
}

// Helper request dengan Bearer token dan organisasi ID
async function sellerRequest<T>(endpoint: string, accessToken: string, organisasiId: number, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("Accept", "application/json");
  headers.set("X-Organisasi-Id", String(organisasiId));

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(result?.error?.message ?? `Request seller gagal: ${response.status}`);
  }

  return result as T;
}

// GET antrean pesanan seller
export async function getSellerOrders(accessToken: string, organisasiId: number, params: SellerOrderParams = {}): Promise<PaginatedResponse<SellerOrder>> {
  const query = new URLSearchParams();

  if (params.status_pesanan) {
    query.set("status_pesanan", params.status_pesanan);
  }

  if (params.id_sesi !== undefined) {
    query.set("id_sesi", String(params.id_sesi));
  }
  if (params.dari) query.set("dari", params.dari);
  if (params.sampai) query.set("sampai", params.sampai);
  if (params.q?.trim()) query.set("q", params.q.trim());
  if (params.kode?.trim()) query.set("kode", params.kode.trim());

  query.set("page", String(params.page ?? 1));
  query.set("limit", String(params.limit ?? 20));

  return sellerRequest<PaginatedResponse<SellerOrder>>(`/seller/pesanan?${query.toString()}`, accessToken, organisasiId);
}

// POST konfirmasi pembayaran
export async function confirmSellerPayment(accessToken: string, organisasiId: number, idPesanan: number) {
  return sellerRequest(`/seller/pesanan/${idPesanan}/bayar`, accessToken, organisasiId, { method: "POST" });
}

// POST tandai pesanan siap diambil
export async function markOrderReady(accessToken: string, organisasiId: number, idPesanan: number) {
  return sellerRequest(`/seller/pesanan/${idPesanan}/siap`, accessToken, organisasiId, { method: "POST" });
}

// POST selesaikan pesanan dengan kode pengambilan
export async function completeSellerOrder(accessToken: string, organisasiId: number, idPesanan: number, kodePengambilan: string) {
  return sellerRequest(`/seller/pesanan/${idPesanan}/selesai`, accessToken, organisasiId, {
    method: "POST",
    body: JSON.stringify({
      kode_pengambilan: kodePengambilan,
    }),
  });
}

// POST batalkan pesanan
export async function cancelSellerOrder(accessToken: string, organisasiId: number, idPesanan: number, alasan?: string) {
  return sellerRequest(`/seller/pesanan/${idPesanan}/batal`, accessToken, organisasiId, {
    method: "POST",
    ...(alasan ? { body: JSON.stringify({ alasan }) } : {}),
  });
}


// P1: Produk organisasi
export type ProductCategory = "MAKANAN_BERAT" | "SNACK" | "MINUMAN" | "MERCHANDISE";
export type ProductType = "READY_STOCK" | "PRE_ORDER";
export interface SellerProductVariant { id_varian: number; nama_varian: string }
export interface SellerProductPickup { id_pickup: number; metode_pickup: string }
export interface SellerProduct {
  id_produk: number; nama_produk: string; kategori: ProductCategory; harga_modal: number; harga_jual: number;
  tipe_penjualan: ProductType; foto_url?: string | null; varian?: SellerProductVariant[]; pickup?: SellerProductPickup[];
}
export interface SellerProductPayload {
  nama_produk: string; kategori: ProductCategory; harga_modal: number; harga_jual: number; tipe_penjualan: ProductType;
  foto_url?: string | null;
}
export interface SellerSessionProduct {
  id_sesi_produk: number; id_produk: number; nama_produk?: string; kuota_awal: number; kuota_sisa: number;
  buka_pesan_pada?: string | null; tutup_pesan_pada?: string | null;
}
export type SellerSessionStatus = "UPCOMING" | "OPEN" | "CLOSED";
export interface SellerSession {
  id_sesi: number; id_spot: number; nama_spot?: string; tanggal_jualan: string; jam_mulai: string; jam_selesai: string;
  status_sesi: SellerSessionStatus; produk?: SellerSessionProduct[]; items?: SellerSessionProduct[];
}
export interface SellerSessionItemPayload {
  id_produk: number; kuota_awal: number; buka_pesan_pada?: string; tutup_pesan_pada?: string;
}
export interface SellerSessionPayload {
  id_spot: number; tanggal_jualan: string; jam_mulai: string; jam_selesai: string; items: SellerSessionItemPayload[];
}
export interface SellerSessionUpdatePayload {
  jam_mulai?: string; jam_selesai?: string; tambah_kuota?: { id_sesi_produk: number; tambahan: number }[];
}
export interface SellerCashRow {
  tanggal?: string;
  id_produk?: number;
  nama_produk?: string;
  id_sesi?: number;
  tanggal_jualan?: string;
  jam_mulai?: string;
  jam_selesai?: string;
  nama_sesi?: string;
  jumlah_item?: number;
  kuantitas?: number;
  jumlah_transaksi?: number;
  omzet: number;
  modal: number;
  laba: number;
}
export interface SellerCashFilter { dari: string; sampai: string; group: "hari" | "produk" | "sesi" }

export async function getSellerProducts(accessToken: string, organisasiId: number, page = 1, limit = 50): Promise<PaginatedResponse<SellerProduct>> {
  const result = await sellerRequest<PaginatedResponse<SellerProduct> | SellerProduct[]>(
    `/seller/produk?page=${page}&limit=${limit}`,
    accessToken,
    organisasiId,
  );
  if (Array.isArray(result)) {
    return { data: result, page, total: result.length };
  }
  return {
    data: Array.isArray(result?.data) ? result.data : [],
    page: result?.page ?? page,
    total: result?.total ?? 0,
  };
}
export async function createSellerProduct(accessToken: string, organisasiId: number, payload: SellerProductPayload): Promise<SellerProduct> {
  const result = await sellerRequest<{ data?: SellerProduct } | SellerProduct>(`/seller/produk`, accessToken, organisasiId, { method: "POST", body: JSON.stringify(payload) });
  return ("data" in result && result.data ? result.data : result) as SellerProduct;
}
export async function updateSellerProduct(accessToken: string, organisasiId: number, idProduk: number, payload: Partial<SellerProductPayload>) {
  return sellerRequest(`/seller/produk/${idProduk}`, accessToken, organisasiId, { method: "PATCH", body: JSON.stringify(payload) });
}
export async function uploadSellerProductPhoto(accessToken: string, organisasiId: number, file: File): Promise<{ foto_url: string }> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`${API_BASE_URL}/seller/produk/upload-foto`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "X-Organisasi-Id": String(organisasiId),
    },
    body: form,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error?.message ?? `Upload foto gagal: ${response.status}`);
  }
  return result as { foto_url: string };
}
export async function addProductVariant(accessToken: string, organisasiId: number, idProduk: number, namaVarian: string) {
  return sellerRequest(`/seller/produk/${idProduk}/varian`, accessToken, organisasiId, { method: "POST", body: JSON.stringify({ nama_varian: namaVarian }) });
}
export async function addProductPickup(accessToken: string, organisasiId: number, idProduk: number, metodePickup: string) {
  return sellerRequest(`/seller/produk/${idProduk}/pickup`, accessToken, organisasiId, { method: "POST", body: JSON.stringify({ metode_pickup: metodePickup }) });
}
export async function removeProductVariant(accessToken: string, organisasiId: number, idProduk: number, idVarian: number) {
  return sellerRequest(`/seller/produk/${idProduk}/varian/${idVarian}`, accessToken, organisasiId, { method: "DELETE" });
}
export async function removeProductPickup(accessToken: string, organisasiId: number, idProduk: number, idPickup: number) {
  return sellerRequest(`/seller/produk/${idProduk}/pickup/${idPickup}`, accessToken, organisasiId, { method: "DELETE" });
}
export async function getSellerSessions(accessToken: string, organisasiId: number, page = 1, limit = 50, dateRange: SellerSessionDateRange = {}): Promise<PaginatedResponse<SellerSession>> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (dateRange.dari) query.set("dari", dateRange.dari);
  if (dateRange.sampai) query.set("sampai", dateRange.sampai);
  return sellerRequest<PaginatedResponse<SellerSession>>(`/seller/sesi?${query}`, accessToken, organisasiId);
}
export async function createSellerSession(accessToken: string, organisasiId: number, payload: SellerSessionPayload) {
  return sellerRequest(`/seller/sesi`, accessToken, organisasiId, { method: "POST", body: JSON.stringify(payload) });
}
export async function updateSellerSession(accessToken: string, organisasiId: number, idSesi: number, payload: SellerSessionUpdatePayload) {
  return sellerRequest(`/seller/sesi/${idSesi}`, accessToken, organisasiId, { method: "PATCH", body: JSON.stringify(payload) });
}
export async function openSellerSession(accessToken: string, organisasiId: number, idSesi: number) {
  return sellerRequest(`/seller/sesi/${idSesi}/buka`, accessToken, organisasiId, { method: "POST" });
}
export async function closeSellerSession(accessToken: string, organisasiId: number, idSesi: number) {
  return sellerRequest(`/seller/sesi/${idSesi}/tutup`, accessToken, organisasiId, { method: "POST" });
}
export async function deleteSellerSession(accessToken: string, organisasiId: number, idSesi: number) {
  return sellerRequest(`/seller/sesi/${idSesi}`, accessToken, organisasiId, { method: "DELETE" });
}
function buildCashQuery(filter: SellerCashFilter): string {
  const query = new URLSearchParams({ group: filter.group });
  if (filter.dari.trim()) {
    query.set("dari", filter.dari.trim());
  }
  if (filter.sampai.trim()) {
    query.set("sampai", filter.sampai.trim());
  }
  return query.toString();
}
export async function getSellerCash(accessToken: string, organisasiId: number, filter: SellerCashFilter): Promise<{ data: SellerCashRow[]; dari?: string; sampai?: string; ringkasan?: { omzet: number; modal: number; laba: number } }> {
  return sellerRequest<{ data: SellerCashRow[]; dari?: string; sampai?: string; ringkasan?: { omzet: number; modal: number; laba: number } }>(
    `/seller/kas?${buildCashQuery(filter)}`,
    accessToken,
    organisasiId,
  );
}
export async function exportSellerCashCsv(accessToken: string, organisasiId: number, filter: SellerCashFilter): Promise<Blob> {
  const response = await fetch(`${API_BASE_URL}/seller/kas/export.csv?${buildCashQuery(filter)}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "text/csv", "X-Organisasi-Id": String(organisasiId) },
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error?.message ?? `Ekspor kas gagal: ${response.status}`);
  }
  return response.blob();
}
export async function uploadSellerQris(accessToken: string, organisasiId: number, file: File): Promise<{ id_organisasi: number; qris_url: string }> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`${API_BASE_URL}/seller/organisasi/qris`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "X-Organisasi-Id": String(organisasiId),
    },
    body: form,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error?.message ?? `Upload QRIS gagal: ${response.status}`);
  }
  return result as { id_organisasi: number; qris_url: string };
}
export async function removeSellerQris(accessToken: string, organisasiId: number): Promise<{ id_organisasi: number; qris_url: null }> {
  return sellerRequest<{ id_organisasi: number; qris_url: null }>(`/seller/organisasi/qris`, accessToken, organisasiId, { method: "DELETE" });
}
