"""Model body request (validasi bentuk; aturan bisnis ada di SQL/transaksi)."""

from __future__ import annotations

from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, Field

Kategori = Literal["MAKANAN_BERAT", "SNACK", "MINUMAN", "MERCHANDISE"]
TipePenjualan = Literal["READY_STOCK", "PRE_ORDER"]
MetodeBayar = Literal["CASH_COD", "QRIS"]


# --- Autentikasi & profil -------------------------------------------------
class RegisterRequest(BaseModel):
    nim: str = Field(min_length=1, max_length=15)
    nama: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=100)
    no_hp: str = Field(min_length=1, max_length=20)
    id_prodi: int
    password: str = Field(min_length=1)


class LoginRequest(BaseModel):
    identifier: str | None = None
    email: str | None = None
    nim: str | None = None
    password: str = Field(min_length=1)


class MeUpdate(BaseModel):
    nama: str | None = Field(default=None, min_length=1, max_length=100)
    no_hp: str | None = Field(default=None, min_length=1, max_length=20)
    password: str | None = Field(default=None, min_length=1)


# --- Pesanan --------------------------------------------------------------
class OrderItem(BaseModel):
    id_sesi_produk: int
    id_varian: int | None = None
    id_pickup: int | None = None
    jumlah: int = Field(ge=1)


class OrderCreate(BaseModel):
    id_sesi: int
    metode_bayar: MetodeBayar
    items: list[OrderItem] = Field(min_length=1)


class OrderAction(BaseModel):
    kode_pengambilan: str | None = None
    alasan: str | None = None


# --- Pengajuan seller -----------------------------------------------------
class PengajuanCreate(BaseModel):
    id_organisasi: int
    alasan: str = Field(min_length=1)
    bukti_url: str | None = None


class PengajuanReject(BaseModel):
    catatan_admin: str = Field(min_length=1)


# --- Produk ---------------------------------------------------------------
class ProdukCreate(BaseModel):
    nama_produk: str = Field(min_length=1, max_length=100)
    kategori: Kategori
    harga_modal: float = Field(gt=0)
    harga_jual: float = Field(gt=0)
    tipe_penjualan: TipePenjualan
    foto_url: str | None = Field(default=None, max_length=500)
    varian: list[str] = Field(default_factory=list)
    pickup: list[str] = Field(default_factory=list)


class ProdukUpdate(BaseModel):
    nama_produk: str | None = Field(default=None, min_length=1, max_length=100)
    kategori: Kategori | None = None
    harga_modal: float | None = Field(default=None, gt=0)
    harga_jual: float | None = Field(default=None, gt=0)
    tipe_penjualan: TipePenjualan | None = None
    foto_url: str | None = Field(default=None, max_length=500)


class VarianCreate(BaseModel):
    nama_varian: str = Field(min_length=1, max_length=50)


class PickupCreate(BaseModel):
    metode_pickup: str = Field(min_length=1, max_length=50)


class ChildDelete(BaseModel):
    id_varian: int | None = None
    id_pickup: int | None = None


# --- Sesi ----------------------------------------------------------------
class SesiItemCreate(BaseModel):
    id_produk: int
    kuota_awal: int = Field(ge=1)
    buka_pesan_pada: datetime | None = None
    tutup_pesan_pada: datetime | None = None


class SesiCreate(BaseModel):
    id_spot: int
    tanggal_jualan: date
    jam_mulai: time
    jam_selesai: time
    items: list[SesiItemCreate] = Field(min_length=1)


class TambahKuotaItem(BaseModel):
    id_sesi_produk: int
    tambahan: int = Field(ge=1)


class SesiUpdate(BaseModel):
    jam_mulai: time | None = None
    jam_selesai: time | None = None
    tambah_kuota: list[TambahKuotaItem] = Field(default_factory=list)


# --- Admin master --------------------------------------------------------
class FakultasCreate(BaseModel):
    nama_fakultas: str = Field(min_length=1, max_length=50)


class FakultasUpdate(BaseModel):
    nama_fakultas: str = Field(min_length=1, max_length=50)


class ProdiCreate(BaseModel):
    id_fakultas: int
    nama_prodi: str = Field(min_length=1, max_length=50)


class ProdiUpdate(BaseModel):
    id_fakultas: int | None = None
    nama_prodi: str | None = Field(default=None, min_length=1, max_length=50)


class OrganisasiCreate(BaseModel):
    nama_organisasi: str = Field(min_length=1, max_length=100)
    nama_proker: str = Field(min_length=1, max_length=100)
    id_fakultas_induk: int
    rekening_tujuan: str = Field(min_length=1, max_length=50)


class OrganisasiUpdate(BaseModel):
    nama_organisasi: str | None = Field(default=None, min_length=1, max_length=100)
    nama_proker: str | None = Field(default=None, min_length=1, max_length=100)
    id_fakultas_induk: int | None = None
    rekening_tujuan: str | None = Field(default=None, min_length=1, max_length=50)


class SpotCreate(BaseModel):
    id_fakultas: int
    nama_spot: str = Field(min_length=1, max_length=100)
    patokan_lokasi: str | None = None


class SpotUpdate(BaseModel):
    id_fakultas: int | None = None
    nama_spot: str | None = Field(default=None, min_length=1, max_length=100)
    patokan_lokasi: str | None = None


class UserActiveUpdate(BaseModel):
    is_aktif: bool


# --- Benchmark -----------------------------------------------------------
class BenchmarkRequest(BaseModel):
    skenario: str
    mode: Literal["dengan_indeks", "tanpa_indeks"] = "dengan_indeks"
    params: dict | None = None
