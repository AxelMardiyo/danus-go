import { readJsonError, safeFetch } from "./apiClient";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export type PaymentMethod = "QRIS" | "CASH_COD";

export type BuyerOrderStatus = "PENDING" | "PAID" | "READY_TO_PICKUP" | "COMPLETED" | "CANCELLED";

export interface RadarProduct {
  id_sesi_produk: number;
  id_produk: number;
  nama_produk: string;
  kategori: string;
  harga_jual: number;
  tipe_penjualan: "READY_STOCK" | "PRE_ORDER";
  foto_url?: string | null;
  kuota_awal: number;
  kuota_sisa: number;
  status_stok: string;
  badge_kuota: string;
  buka_pesan_pada?: string | null;
  tutup_pesan_pada?: string | null;
  varian?: {
    id_varian: number;
    nama_varian: string;
  }[];
  pickup?: {
    id_pickup: number;
    metode_pickup: string;
  }[];
}

export interface RadarSession {
  id_sesi: number;
  id_organisasi: number;
  nama_organisasi: string;
  qris_url?: string | null;
  id_spot: number;
  nama_spot: string;
  patokan_lokasi: string;
  id_fakultas: number;
  nama_fakultas: string;
  tanggal_jualan: string;
  jam_mulai: string;
  jam_selesai: string;
  status_sesi: string;
  total_kuota_sisa: number;
  produk: RadarProduct[];
}

export interface RadarSessionDetail extends Omit<RadarSession, "total_kuota_sisa"> {
  nama_proker?: string | null;
  total_kuota_sisa?: number;
}

export interface BuyerOrder {
  id_pesanan: number;
  id_sesi: number;
  waktu_pesan: string;
  metode_bayar: PaymentMethod;
  status_pesanan: BuyerOrderStatus;
  kode_pengambilan: string;
  kedaluwarsa_pada: string | null;
  total_bayar: number;
  buyer_konfirmasi_bayar_pada?: string | null;
  dibayar_pada?: string | null;
  siap_pada?: string | null;
  selesai_pada?: string | null;
  dibatalkan_pada?: string | null;
}

/**
 * Item produk yang terdapat dalam detail pesanan.
 */
export interface BuyerOrderDetailItem {
  id_detail: number;
  id_sesi_produk: number;
  id_varian: number | null;
  id_pickup: number | null;
  jumlah_item: number;
  harga_satuan: number;
  harga_modal_satuan: number;
  subtotal: number;
  nama_produk: string;
  foto_url?: string | null;
  nama_varian: string | null;
  metode_pickup: string | null;
}

/**
 * Detail lengkap pesanan buyer.
 * Data ini berasal dari GET /pesanan/{id_pesanan}.
 */
export interface BuyerOrderDetail extends BuyerOrder {
  id_mahasiswa: number;
  nama_organisasi: string;
  qris_url?: string | null;
  rekening_tujuan?: string | null;
  nama_spot: string;
  patokan_lokasi: string;
  tanggal_jualan: string;
  jam_mulai: string;
  jam_selesai: string;
  dibayar_pada: string | null;
  siap_pada: string | null;
  selesai_pada: string | null;
  dibatalkan_pada: string | null;
  items: BuyerOrderDetailItem[];
}

export interface Paginated<T> {
  data: T[];
  page: number;
  total: number;
}

async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);

  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");

  if (init.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await safeFetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    throw new Error(await readJsonError(response, "Request gagal"));
  }

  return (await response.json()) as T;
}

export function getRadar(
  token: string,
  params: {
    id_fakultas?: number;
    id_spot?: number;
    kategori?: string;
    harga_min?: number;
    harga_max?: number;
    sort?: "tutup" | "kuota";
    page?: number;
    limit?: number;
  } = {},
) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });

  return request<Paginated<RadarSession>>(`/radar${query.size ? `?${query}` : ""}`, token);
}

/**
 * Mengambil detail lengkap satu sesi jualan beserta varian dan metode pickup produk.
 */
export function getRadarSessionDetail(token: string, idSesi: number) {
  return request<RadarSessionDetail>(`/sesi/${idSesi}`, token);
}

export function getBuyerOrders(
  token: string,
  params: {
    status?: BuyerOrderStatus;
    page?: number;
    limit?: number;
  } = {},
) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) {
      query.set(key, String(value));
    }
  });

  return request<Paginated<BuyerOrder>>(`/pesanan${query.size ? `?${query}` : ""}`, token);
}

/**
 * Mengambil detail satu pesanan buyer.
 */
export function getBuyerOrderDetail(token: string, idPesanan: number) {
  return request<BuyerOrderDetail>(`/pesanan/${idPesanan}`, token);
}

export function createBuyerOrder(
  token: string,
  payload: {
    id_sesi: number;
    metode_bayar: PaymentMethod;
    items: {
      id_sesi_produk: number;
      jumlah: number;
      id_varian?: number;
      id_pickup?: number;
    }[];
  },
) {
  return request<BuyerOrder>("/pesanan", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function cancelBuyerOrder(token: string, idPesanan: number) {
  return request<{
    id_pesanan: number;
    status_pesanan: BuyerOrderStatus;
  }>(`/pesanan/${idPesanan}/batal`, token, {
    method: "POST",
  });
}

export function confirmBuyerQrisPayment(token: string, idPesanan: number) {
  return request<{
    id_pesanan: number;
    status_pesanan: BuyerOrderStatus;
    buyer_konfirmasi_bayar_pada: string;
  }>(`/pesanan/${idPesanan}/konfirmasi-bayar`, token, {
    method: "POST",
  });
}
