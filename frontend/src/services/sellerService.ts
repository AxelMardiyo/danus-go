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
}

// Filter antrean seller
export interface SellerOrderParams {
  status_pesanan?: OrderStatus;
  id_sesi?: number;
  page?: number;
  limit?: number;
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
  tipe_penjualan: ProductType; varian?: SellerProductVariant[]; pickup?: SellerProductPickup[];
}
export interface SellerProductPayload {
  nama_produk: string; kategori: ProductCategory; harga_modal: number; harga_jual: number; tipe_penjualan: ProductType;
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
  jam_mulai?: string; jam_selesai?: string; tambah_kuota?: { id_sesi_produk: number; jumlah: number }[];
}
export interface SellerCashRow {
  tanggal?: string; nama_produk?: string; nama_sesi?: string; jumlah_item?: number; omzet: number; modal: number; laba: number;
}
export interface SellerCashFilter { dari: string; sampai: string; group: "hari" | "produk" | "sesi" }

export async function getSellerProducts(accessToken: string, organisasiId: number, page = 1, limit = 50): Promise<PaginatedResponse<SellerProduct>> {
  return sellerRequest<PaginatedResponse<SellerProduct>>(`/seller/produk?page=${page}&limit=${limit}`, accessToken, organisasiId);
}
export async function createSellerProduct(accessToken: string, organisasiId: number, payload: SellerProductPayload): Promise<SellerProduct> {
  const result = await sellerRequest<{ data?: SellerProduct } | SellerProduct>(`/seller/produk`, accessToken, organisasiId, { method: "POST", body: JSON.stringify(payload) });
  return ("data" in result && result.data ? result.data : result) as SellerProduct;
}
export async function updateSellerProduct(accessToken: string, organisasiId: number, idProduk: number, payload: Partial<SellerProductPayload>) {
  return sellerRequest(`/seller/produk/${idProduk}`, accessToken, organisasiId, { method: "PATCH", body: JSON.stringify(payload) });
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
export async function getSellerSessions(accessToken: string, organisasiId: number, page = 1, limit = 50): Promise<PaginatedResponse<SellerSession>> {
  return sellerRequest<PaginatedResponse<SellerSession>>(`/seller/sesi?page=${page}&limit=${limit}`, accessToken, organisasiId);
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
export async function getSellerCash(accessToken: string, organisasiId: number, filter: SellerCashFilter): Promise<{ data: SellerCashRow[] }> {
  const query = new URLSearchParams({ dari: filter.dari, sampai: filter.sampai, group: filter.group });
  return sellerRequest<{ data: SellerCashRow[] }>(`/seller/kas?${query.toString()}`, accessToken, organisasiId);
}
export async function exportSellerCashCsv(accessToken: string, organisasiId: number, filter: SellerCashFilter): Promise<Blob> {
  const query = new URLSearchParams({ dari: filter.dari, sampai: filter.sampai, group: filter.group });
  const response = await fetch(`${API_BASE_URL}/seller/kas/export.csv?${query.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "text/csv", "X-Organisasi-Id": String(organisasiId) },
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error?.message ?? `Ekspor kas gagal: ${response.status}`);
  }
  return response.blob();
}
