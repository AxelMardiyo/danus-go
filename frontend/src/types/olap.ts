export interface OlapSummary {
  kuantitas: number;
  total_omzet: number;
  total_modal: number;
  laba: number;
  jumlah_transaksi: number;
  produk_terlaris: {
    nama_produk: string;
    kuantitas: number;
  } | null;
}

export interface OlapFilter {
  kategori: string | null;
  jam_dari: number | null;
  jam_sampai: number | null;
  id_fakultas: number | null;
  dari: string | null;
  sampai: string | null;
}

export interface OlapDataRow {
  universitas?: string | null;
  fakultas?: string | null;
  organisasi?: string | null;
  kategori?: string | null;
  produk?: string | null;
  tanggal?: string | null;
  tahun?: number | null;
  bulan?: number | null;
  kuartal?: number | null;

  kuantitas: number;
  omzet: number;
  modal: number;
  laba: number;
  jumlah_transaksi: number;
}

export interface OlapResponse {
  group_by: string[];
  rollup: boolean;
  cube: boolean;
  filter: OlapFilter;
  ringkasan: OlapSummary;
  data: OlapDataRow[];
}

export interface HeatmapDataRow {
  jam: number;
  fakultas: string;
  kuantitas: number;
  omzet: number;
}

export interface HeatmapResponse {
  data: HeatmapDataRow[];
}
export interface Fakultas {
  id_fakultas: number;
  nama_fakultas: string;
}
