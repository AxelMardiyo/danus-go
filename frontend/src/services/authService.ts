export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface AuthUser {
  id_mahasiswa: number;
  nim: string;
  nama: string;
  email: string;
  role: "ADMIN" | "SELLER" | "BUYER";
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

const API_BASE_URL = "http://localhost:8000/api/v1";

export async function login(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result?.error?.message ?? "Login gagal");
  }

  return result as LoginResponse;
}

export async function getMe(accessToken: string): Promise<AuthUser> {
  const response = await fetch(`${API_BASE_URL}/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result?.error?.message ?? "Gagal mengambil profil pengguna");
  }

  return result as AuthUser;
}
