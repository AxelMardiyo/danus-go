import { readJsonError, safeFetch } from "./apiClient";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUser {
  id_mahasiswa: number;
  nim: string;
  nama: string;
  email: string;
  role: "ADMIN" | "SELLER" | "BUYER";
  organisasi?: { id_organisasi: number; nama_organisasi: string; nama_proker?: string; rekening_tujuan?: string; qris_url?: string | null; nama_fakultas?: string }[];
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export async function login(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await safeFetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    throw new Error(await readJsonError(response, "Login gagal"));
  }

  return (await response.json()) as LoginResponse;
}

export async function getMe(accessToken: string): Promise<AuthUser> {
  const response = await safeFetch(`${API_BASE_URL}/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(await readJsonError(response, "Gagal mengambil profil pengguna"));
  }

  return (await response.json()) as AuthUser;
}

export interface RegisterRequest {
  nim: string;
  nama: string;
  email: string;
  no_hp: string;
  id_prodi: number;
  password: string;
}

/** Registrasi akun baru; backend menentukan role awal BUYER. */
export async function register(payload: RegisterRequest): Promise<{ message?: string }> {
  const response = await safeFetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await readJsonError(response, "Pendaftaran gagal."));
  return (await response.json().catch(() => ({}))) as { message?: string };
}
