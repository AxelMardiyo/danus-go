import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { readJsonError, safeFetch } from "../../services/apiClient";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { useToast } from "../../components/ui/toastContext";

interface MeDetail {
  id_mahasiswa?: number;
  nim?: string;
  nama?: string;
  email?: string;
  no_hp?: string;
  role?: string;
  nama_prodi?: string;
  nama_fakultas?: string;
}

export default function AdminProfilePage() {
  const { token, user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [meDetail, setMeDetail] = useState<MeDetail | null>(null);
  const [name, setName] = useState(user?.nama ?? "");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    safeFetch(`${API_BASE_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat profil."));
        return (await res.json()) as MeDetail;
      })
      .then((me: MeDetail) => {
        if (!active) return;
        setMeDetail(me);
        setName(me.nama ?? user?.nama ?? "");
        setPhone(me.no_hp ?? "");
      })
      .catch((e: Error) => {
        if (!active) return;
        setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [token, user?.nama]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const payload: { nama: string; no_hp: string; password?: string } = {
        nama: name.trim(),
        no_hp: phone.trim(),
      };
      if (password.trim()) payload.password = password;
      const res = await safeFetch(`${API_BASE_URL}/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await readJsonError(res, "Gagal memperbarui profil."));
      setPassword("");
      setNotice("Profil admin berhasil diperbarui.");
      showToast("Profil admin berhasil diperbarui.", "success");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal memperbarui profil.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  const displayName = meDetail?.nama || user?.nama || "Admin DanusGo";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs text-text-muted">Admin / Profil Akun</p>
        <h1 className="mt-2 font-[Poppins] text-2xl font-semibold text-text-primary">Profil admin</h1>
        <p className="mt-1 text-sm text-text-muted">
          Kelola informasi akun administrator dan keamanan sesi Anda.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white">
              {initials || "AD"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-[Poppins] text-lg font-semibold text-text-primary">{displayName}</h2>
                <Badge variant="info">{meDetail?.role ?? user?.role ?? "ADMIN"}</Badge>
              </div>
              <p className="mt-0.5 text-sm text-text-muted">
                {meDetail?.email ?? "—"} {meDetail?.nim ? `· NIM ${meDetail.nim}` : ""}
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="admin-name" className="mb-1.5 block text-xs font-semibold text-text-secondary">
                  Nama lengkap
                </label>
                <input
                  id="admin-name"
                  className="h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap"
                />
              </div>
              <div>
                <label htmlFor="admin-phone" className="mb-1.5 block text-xs font-semibold text-text-secondary">
                  Nomor HP / WhatsApp
                </label>
                <input
                  id="admin-phone"
                  className="h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-text-secondary">
                Password baru (opsional)
              </label>
              <input
                id="admin-password"
                type="password"
                className="h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-container"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kosongkan jika tidak ingin mengubah password"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="rounded-xl bg-sage px-3 py-2 text-xs font-medium text-brand sm:text-sm">
                {notice}
              </p>
            )}

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Menyimpan…" : "Simpan perubahan"}
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card>
            <h3 className="font-[Poppins] text-base font-semibold text-text-primary">Informasi akun</h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <dt className="text-text-muted">Role</dt>
                <dd className="font-medium text-text-primary">{meDetail?.role ?? user?.role ?? "ADMIN"}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <dt className="text-text-muted">NIM</dt>
                <dd className="font-medium tabular-nums text-text-primary">{meDetail?.nim ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <dt className="text-text-muted">Program Studi</dt>
                <dd className="text-right font-medium text-text-primary">{meDetail?.nama_prodi ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-text-muted">Fakultas</dt>
                <dd className="text-right font-medium text-text-primary">{meDetail?.nama_fakultas ?? "—"}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h3 className="font-[Poppins] text-base font-semibold text-text-primary">Sesi & navigasi</h3>
            <p className="mt-1 text-xs text-text-muted">
              Keluar dari akun administrator atau kembali ke ringkasan kendali.
            </p>
            <div className="mt-4 space-y-2.5">
              <Button variant="secondary" fullWidth onClick={() => navigate("/admin/ringkasan")}>
                Kembali ke Ringkasan
              </Button>
              <Button variant="danger" fullWidth onClick={handleLogout}>
                Keluar dari akun
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
