/**
 * Pembungkus fetch bersama agar error jaringan & HTTP selalu berbahasa Indonesia yang ramah.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export function resolveMediaUrl(pathOrUrl?: string | null): string | null {
  const raw = pathOrUrl?.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:") || raw.startsWith("blob:")) {
    return raw;
  }
  const apiOrigin = API_BASE_URL.replace(/\/api\/v\d+\/?$/i, "").replace(/\/+$/, "");
  return raw.startsWith("/") ? `${apiOrigin}${raw}` : `${apiOrigin}/${raw}`;
}

export async function safeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error("Koneksi bermasalah. Periksa internet atau status server lalu coba lagi.");
  }
}

export async function readJsonError(
  response: Response,
  fallbackPrefix = "Permintaan gagal",
): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: { message?: string };
    message?: string;
  } | null;

  const serverMessage = body?.error?.message ?? body?.message;
  if (serverMessage) return serverMessage;

  if (response.status === 401) return "Sesi login telah berakhir. Silakan masuk kembali.";
  if (response.status === 403) return "Akun tidak memiliki akses untuk tindakan ini.";
  if (response.status === 404) return "Data yang diminta tidak ditemukan.";
  if (response.status >= 500) return "Terjadi gangguan pada server. Silakan coba sebentar lagi.";

  return `${fallbackPrefix} (${response.status}).`;
}
