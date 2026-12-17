import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { BuyerNav } from "../components/layout/BuyerNav";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import ExportButtons from "../components/ui/ExportButtons";
import Icon from "../components/ui/Icon";
import PaginationBar from "../components/ui/PaginationBar";
import { SkeletonTableRows } from "../components/ui/Skeleton";
import { useToast } from "../components/ui/toastContext";
import { readJsonError, safeFetch } from "../services/apiClient";
import { exportToCsv, exportToXlsx } from "../utils/exportData";

const API = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
const moneyless = (v: string) => v.trim();
async function api<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await safeFetch(`${API}${path}`, { ...init, headers });
  if (!response.ok) throw new Error(await readJsonError(response, "Request gagal"));
  return (await response.json()) as T;
}

const panel = "rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]";
const field = "min-h-11 w-full rounded-[12px] border border-border bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-container";
const mobileField = "min-h-12 w-full rounded-[12px] border border-border bg-surface px-3.5 text-[15px] text-text-primary outline-none focus:border-brand focus:ring-2 focus:ring-brand-container";
const title = "font-[Poppins] text-2xl font-semibold tracking-tight text-text-primary";

interface MeDetail {
  id_mahasiswa: number;
  nim: string;
  nama: string;
  email: string;
  no_hp?: string | null;
  role: "ADMIN" | "SELLER" | "BUYER";
  prodi?: {
    id_prodi: number;
    nama_prodi: string;
    id_fakultas: number;
    nama_fakultas: string;
  } | null;
  organisasi?: {
    id_organisasi: number;
    nama_organisasi: string;
    nama_proker?: string;
    rekening_tujuan?: string;
    nama_fakultas?: string;
  }[];
}

function getInitials(name?: string): string {
  if (!name?.trim()) return "DG";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfilePage() {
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
    api<MeDetail>("/me", token)
      .then((me) => {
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
        nama: moneyless(name),
        no_hp: moneyless(phone),
      };
      if (password.trim()) payload.password = password;
      await api("/me", token, { method: "PATCH", body: JSON.stringify(payload) });
      setPassword("");
      setNotice("Profil berhasil diperbarui.");
      showToast("Profil berhasil diperbarui.", "success");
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

  const orgList = meDetail?.organisasi ?? user?.organisasi ?? [];
  const isBuyerOrSeller = (meDetail?.role ?? user?.role) !== "ADMIN";

  const content = (
    <div className={isBuyerOrSeller ? "mx-auto max-w-2xl px-4 pt-5 md:px-6 md:pt-7" : ""}>
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-text-secondary">Akun Mahasiswa</p>
          <h1 className="font-[Poppins] text-2xl font-bold leading-[30px] text-text-primary">
            Profil saya
          </h1>
        </div>
        {isBuyerOrSeller ? (
          <Badge variant={user?.role === "SELLER" ? "success" : "info"}>
            {user?.role ?? "BUYER"}
          </Badge>
        ) : null}
      </header>

      {/* Identity Summary Card */}
      <section className={`${panel} mt-4 flex items-center gap-3.5`}>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand font-[Poppins] text-base font-bold text-white">
          {getInitials(name || user?.nama)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-[Poppins] text-base font-semibold text-text-primary">
            {name || user?.nama || "Mahasiswa"}
          </p>
          <p className="truncate text-xs text-text-secondary">
            NIM {meDetail?.nim ?? user?.nim ?? "—"} · {meDetail?.email ?? user?.email ?? "—"}
          </p>
          {meDetail?.prodi ? (
            <p className="mt-1 truncate text-xs font-semibold text-brand">
              {meDetail.prodi.nama_prodi} · {meDetail.prodi.nama_fakultas}
            </p>
          ) : null}
        </div>
      </section>

      {/* Account Edit Form */}
      <form onSubmit={submit} className={`${panel} mt-4 space-y-4`}>
        <h2 className="font-[Poppins] text-base font-semibold text-text-primary">
          Data akun
        </h2>
        <div className="grid gap-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
              Nama lengkap
            </label>
            <input
              className={isBuyerOrSeller ? mobileField : field}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
              Nomor HP (WhatsApp)
            </label>
            <input
              className={isBuyerOrSeller ? mobileField : field}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
            Kata sandi baru (opsional)
          </label>
          <input
            className={isBuyerOrSeller ? mobileField : field}
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Kosongkan jika tidak ingin mengubah password"
          />
        </div>

        {notice ? (
          <p role="status" className="rounded-xl bg-sage px-3 py-2 text-xs font-medium text-sage-text sm:text-sm">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" fullWidth className="min-h-12 text-sm" disabled={busy}>
          {busy ? "Menyimpan…" : "Simpan Perubahan"}
        </Button>
      </form>

      {/* Seller Membership & Apply Section */}
      {isBuyerOrSeller ? (
        <section className={`${panel} mt-4 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-[Poppins] text-base font-semibold text-text-primary">
                Keanggotaan seller
              </h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                {orgList.length > 0
                  ? "Organisasi yang kamu kelola di DanusGo"
                  : "Ingin membuka stand danusan untuk HMJ/BEM/UKM?"}
              </p>
            </div>
            <Icon name="store" size={20} className="text-brand" />
          </div>

          {orgList.length > 0 ? (
            <div className="space-y-2.5">
              {orgList.map((o) => (
                <div
                  key={o.id_organisasi}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-background p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text-primary">
                      {o.nama_organisasi}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {[o.nama_proker, o.nama_fakultas].filter(Boolean).join(" · ") || "Organisasi terverifikasi"}
                    </p>
                  </div>
                  <Button size="md" variant="secondary" onClick={() => navigate("/seller")}>
                    Buka Dashboard →
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          <Button
            variant="outline"
            size="lg"
            fullWidth
            className="min-h-12 text-sm"
            onClick={() => navigate("/ajukan-seller")}
          >
            {orgList.length > 0 ? "Ajukan Jadi Seller Organisasi Lain" : "Ajukan Jadi Seller →"}
          </Button>
        </section>
      ) : null}

      {/* Logout Button */}
      <div className="mt-4">
        <Button variant="danger" size="lg" fullWidth className="min-h-12 text-sm" onClick={handleLogout}>
          Keluar Akun
        </Button>
      </div>
    </div>
  );

  if (isBuyerOrSeller) {
    return (
      <main className="min-h-screen bg-background pb-24 text-text-primary md:pb-12">
        <BuyerNav active="profile" />
        {content}
      </main>
    );
  }

  return <section className="max-w-2xl space-y-5">{content}</section>;
}

interface Org {
  id_organisasi: number;
  nama_organisasi: string;
  nama_proker?: string;
}
interface Application {
  id_pengajuan?: number;
  id_organisasi: number;
  nama_organisasi?: string;
  alasan: string;
  bukti_url: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  catatan_admin?: string;
  dibuat_pada?: string;
}

export function ApplySellerPage() {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [meDetail, setMeDetail] = useState<MeDetail | null>(null);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [orgId, setOrgId] = useState("");
  const [reason, setReason] = useState("");
  const [proof, setProof] = useState("");
  const [declared, setDeclared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const [me, o, a] = await Promise.all([
        api<MeDetail>("/me", token),
        api<{ data?: Org[] } | Org[]>("/master/organisasi", token),
        api<{ data?: Application[] } | Application[]>("/pengajuan-seller", token),
      ]);
      setMeDetail(me);
      setOrgs(Array.isArray(o) ? o : o.data ?? []);
      setApps(Array.isArray(a) ? a : a.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data.");
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([
      api<MeDetail>("/me", token),
      api<{ data?: Org[] } | Org[]>("/master/organisasi", token),
      api<{ data?: Application[] } | Application[]>("/pengajuan-seller", token),
    ])
      .then(([me, o, a]) => {
        if (!active) return;
        setMeDetail(me);
        setOrgs(Array.isArray(o) ? o : o.data ?? []);
        setApps(Array.isArray(a) ? a : a.data ?? []);
      })
      .catch((e: Error) => {
        if (!active) return;
        setError(e.message || "Gagal memuat data.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  const pendingSelected = Boolean(
    orgId && apps.some((a) => a.status === "PENDING" && String(a.id_organisasi) === orgId),
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token || !declared) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await api("/pengajuan-seller", token, {
        method: "POST",
        body: JSON.stringify({
          id_organisasi: Number(orgId),
          alasan: reason.trim(),
          bukti_url: proof.trim(),
        }),
      });
      setNotice("Pengajuan seller berhasil dikirim. Admin akan meninjau pengajuanmu.");
      showToast("Pengajuan seller berhasil dikirim.", "success");
      setReason("");
      setProof("");
      setDeclared(false);
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Pengajuan gagal.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background pb-24 text-text-primary md:pb-12">
      <BuyerNav active="profile" />
      <div className="mx-auto max-w-2xl px-4 pt-4 md:px-6 md:pt-7">
        <header className="flex min-h-11 items-center gap-3">
          <button
            type="button"
            aria-label="Kembali ke profil"
            onClick={() => navigate("/profil")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-brand shadow-sm transition hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name="arrowLeft" size={18} />
          </button>
          <div>
            <h1 className="font-[Poppins] text-base font-semibold leading-6">Ajukan jadi seller</h1>
            <p className="text-xs text-text-secondary">
              Daftarkan akses panitia organisasi danusan
            </p>
          </div>
        </header>

        {/* Verification Info Card */}
        <section className="mt-4 rounded-[20px] border border-brand/20 bg-brand-container/60 p-4 text-brand">
          <p className="font-[Poppins] text-base font-semibold">Alur verifikasi panitia</p>
          <p className="mt-1 text-sm leading-relaxed">
            Pengajuan ditinjau Admin kampus. Sambil menunggu persetujuan, akunmu tetap bisa
            menggunakan Radar Jajanan sebagai Buyer.
          </p>
        </section>

        {/* Read-only Student Identity */}
        <section className={`${panel} mt-3.5`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Identitas Pemohon
          </p>
          <p className="mt-1.5 text-base font-semibold text-text-primary">
            {meDetail?.nama ?? user?.nama ?? "—"} ({meDetail?.nim ?? user?.nim ?? "—"})
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {meDetail?.prodi
              ? `${meDetail.prodi.nama_prodi} · ${meDetail.prodi.nama_fakultas}`
              : meDetail?.email ?? user?.email ?? "—"}
          </p>
        </section>

        {/* Application Form */}
        <form onSubmit={submit} className={`${panel} mt-3.5 space-y-4`}>
          <h2 className="font-[Poppins] text-base font-semibold text-text-primary">
            Formulir pengajuan
          </h2>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
              Organisasi Kemahasiswaan
            </label>
            <select
              className={mobileField}
              required
              value={orgId}
              onChange={(e) => setOrgId(e.target.value)}
            >
              <option value="">Pilih organisasi</option>
              {orgs.map((o) => (
                <option key={o.id_organisasi} value={o.id_organisasi}>
                  #{o.id_organisasi} — {o.nama_organisasi}
                  {o.nama_proker ? ` (${o.nama_proker})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
              Alasan pengajuan &amp; peran kepanitiaan
            </label>
            <textarea
              className={`${mobileField} min-h-28 py-3`}
              required
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan jabatanmu di divisi dana usaha atau kegiatan proker…"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-secondary">
              Tautan bukti (SK kepanitiaan / surat tugas)
            </label>
            <input
              className={mobileField}
              required
              type="url"
              value={proof}
              onChange={(e) => setProof(e.target.value)}
              placeholder="https://drive.google.com/..."
            />
          </div>

          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-surface-low p-3.5 text-xs leading-relaxed text-text-primary">
            <input
              type="checkbox"
              checked={declared}
              onChange={(e) => setDeclared(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            />
            <span>
              Saya menyatakan data kepanitiaan dan tautan bukti di atas benar serta siap
              bertanggung jawab mengelola stok &amp; pembayaran stand.
            </span>
          </label>

          {pendingSelected ? (
            <p className="rounded-[12px] bg-mustard-container p-3.5 text-sm font-medium text-mustard-text">
              Masih ada pengajuan PENDING untuk organisasi ini. Tunggu hasil verifikasi admin.
            </p>
          ) : null}

          {notice ? (
            <p role="status" className="rounded-xl bg-sage px-3 py-2 text-xs font-medium text-sage-text sm:text-sm">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-xl bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            size="lg"
            fullWidth
            className="min-h-12 text-sm"
            disabled={busy || pendingSelected || !declared || !orgs.length}
          >
            {busy ? "Mengirim pengajuan…" : "Kirim Pengajuan"}
          </Button>
        </form>

        {/* Application History */}
        <Card className="mt-4">
          <h2 className="font-[Poppins] text-base font-semibold">Riwayat pengajuan saya</h2>
          {apps.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">Belum ada riwayat pengajuan seller.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {apps.map((a, i) => (
                <div
                  key={a.id_pengajuan ?? i}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-[Poppins] text-base font-semibold text-text-primary">
                        {a.nama_organisasi ??
                          orgs.find((o) => o.id_organisasi === a.id_organisasi)?.nama_organisasi ??
                          `Organisasi #${a.id_organisasi}`}
                      </p>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {a.dibuat_pada
                          ? new Date(a.dibuat_pada).toLocaleDateString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "Tanggal pengajuan"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        a.status === "APPROVED"
                          ? "success"
                          : a.status === "PENDING"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {a.status}
                    </Badge>
                  </div>

                  <p className="mt-2 text-sm text-text-secondary">{a.alasan}</p>
                  {a.catatan_admin ? (
                    <p className="mt-2.5 rounded-lg bg-surface-low p-3 text-xs leading-relaxed text-text-primary">
                      <strong>Catatan Admin:</strong> {a.catatan_admin}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={a.bukti_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline"
                    >
                      Lihat tautan bukti ↗
                    </a>

                    {a.status === "REJECTED" ? (
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => {
                          setOrgId(String(a.id_organisasi));
                          setReason(a.alasan);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        Ajukan Ulang
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}

const masterConfig = [
  {key:"fakultas",label:"Fakultas",id:"id_fakultas",name:"nama_fakultas",sample:["Fakultas Ilmu Komputer","Fakultas Ekonomi dan Bisnis","Fakultas Teknik"]},
  {key:"prodi",label:"Program studi",id:"id_prodi",name:"nama_prodi",sample:["Informatika","Sistem Informasi","Manajemen"]},
  {key:"organisasi",label:"Organisasi",id:"id_organisasi",name:"nama_organisasi",sample:["BEM Fasilkom","HIMATIFA","UKM Basket"]},
  {key:"spot",label:"Spot lokasi",id:"id_spot",name:"nama_spot",sample:["Selasar GKB","Kantin Kampus","Lapangan Basket"]},
] as const;
type MasterKey=typeof masterConfig[number]["key"];
export function AdminMasterPage(){
 const {token}=useAuth();const {showToast}=useToast();const [kind,setKind]=useState<MasterKey>("fakultas");const [rows,setRows]=useState<Record<string,Record<string,unknown>[]>>({});const [fakultasList,setFakultasList]=useState<{id_fakultas:number;nama_fakultas:string}[]>([]);const [page,setPage]=useState(1);const [searchQuery,setSearchQuery]=useState("");const [fakultasFilter,setFakultasFilter]=useState("ALL");const [loading,setLoading]=useState(true);const [name,setName]=useState("");const [fakultasId,setFakultasId]=useState("");const [extra,setExtra]=useState("");const [rekening,setRekening]=useState("");const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [error,setError]=useState("");const [editingRow,setEditingRow]=useState<Record<string,unknown>|null>(null);const config=masterConfig.find(c=>c.key===kind)!;const values=rows[kind]??[];
 const load=useCallback(async(k:MasterKey)=>{if(!token)return;setLoading(true);try{const r=await api<{data?:Record<string,unknown>[]}|Record<string,unknown>[]>(`/master/${k}`,token);const list=Array.isArray(r)?r:r.data??[];setRows(prev=>({...prev,[k]:list}));if(k==="fakultas"){setFakultasList(list.map(item=>({id_fakultas:Number(item.id_fakultas),nama_fakultas:String(item.nama_fakultas??"")})));}}catch(e){setError(e instanceof Error?e.message:"Tidak dapat mengambil master data.");}finally{setLoading(false);}},[token]);
 useEffect(()=>{if(!token)return;let active=true;api<{data?:Record<string,unknown>[]}|Record<string,unknown>[]>("/master/fakultas",token).then(r=>{if(!active)return;const list=Array.isArray(r)?r:r.data??[];setFakultasList(list.map(item=>({id_fakultas:Number(item.id_fakultas),nama_fakultas:String(item.nama_fakultas??"")})));}).catch(()=>{});return()=>{active=false;};},[token]);
 useEffect(()=>{if(!token)return;let active=true;setLoading(true);api<{data?:Record<string,unknown>[]}|Record<string,unknown>[]>(`/master/${kind}`,token).then(r=>{if(active)setRows(prev=>({...prev,[kind]:Array.isArray(r)?r:r.data??[]}));}).catch((e:Error)=>{if(active)setError(e.message||"Tidak dapat mengambil master data.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[token,kind]);
 async function save(e:FormEvent){e.preventDefault();if(!token)return;setBusy(true);setError("");setNotice("");try{const payload:Record<string,unknown>={[config.name]:name.trim()};if(kind==="prodi"||kind==="spot")payload.id_fakultas=Number(fakultasId);if(kind==="organisasi"){payload.id_fakultas_induk=Number(fakultasId);payload.nama_proker=extra.trim();payload.rekening_tujuan=rekening.trim();}if(kind==="spot")payload.patokan_lokasi=extra.trim();await api(`/admin/${kind}`,token,{method:"POST",body:JSON.stringify(payload)});const okMsg=`${config.label} berhasil ditambahkan.`;setNotice(okMsg);showToast(okMsg,"success");setName("");setFakultasId("");setExtra("");setRekening("");await load(kind);}catch(e){const msg=e instanceof Error?e.message:"Gagal menyimpan.";setError(msg);showToast(msg,"error");}finally{setBusy(false);}}
 async function confirmEdit(nextName:string){if(!token||!editingRow)return;const id=editingRow[config.id];setBusy(true);try{const payload={[config.name]:nextName.trim()};await api(`/admin/${kind}/${id}`,token,{method:"PATCH",body:JSON.stringify(payload)});const okMsg=`${config.label} diperbarui.`;setNotice(okMsg);showToast(okMsg,"success");setEditingRow(null);await load(kind);}catch(e){const msg=e instanceof Error?e.message:"Gagal memperbarui data.";setError(msg);showToast(msg,"error");}finally{setBusy(false);}}
 const showFacultyCol=kind==="prodi"||kind==="spot"||kind==="organisasi";
 const filteredValues=values.filter(r=>{
  const q=searchQuery.trim().toLowerCase();
  const matchesQuery=!q||String(r[config.name]??"").toLowerCase().includes(q)||String(r[config.id]??"").toLowerCase().includes(q)||String(r.nama_fakultas??"").toLowerCase().includes(q);
  const matchesFakultas=!showFacultyCol||fakultasFilter==="ALL"||String(r.id_fakultas??r.id_fakultas_induk??"")===fakultasFilter;
  return matchesQuery&&matchesFakultas;
 });
 const pagedValues=filteredValues.slice((page-1)*20,page*20);
 return <section className="space-y-5"><div><p className="text-xs text-text-muted">Admin / Master Data</p><h1 className={`${title} mt-2`}>Master data</h1><p className="mt-1 text-sm text-text-muted">Kelola referensi fakultas, program studi, organisasi, dan spot.</p></div><div className="flex flex-wrap gap-1.5">{masterConfig.map(c=><button type="button" key={c.key} onClick={()=>{setKind(c.key);setPage(1);setSearchQuery("");setFakultasFilter("ALL");setFakultasId("");setNotice("");setError("");}} className={`h-9 rounded-[10px] px-3.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-brand ${kind===c.key?"bg-brand text-white":"border border-border bg-surface text-text-secondary hover:bg-surface-low"}`}>{c.label}</button>)}</div>
 <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"><Card padding="none"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4"><div><h2 className="font-[Poppins] font-semibold">Daftar {config.label.toLowerCase()}</h2><p className="mt-1 text-xs text-text-muted">Data aktual dari endpoint master jika tersedia.</p></div><ExportButtons disabled={!filteredValues.length} onExportCsv={() => { const keys = filteredValues.length ? Object.keys(filteredValues[0]) : [config.id, config.name]; exportToCsv(`master-${kind}`, keys, filteredValues.map((r) => keys.map((k) => { const v = r[k]; return typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? v : v == null ? "" : JSON.stringify(v); }))); }} onExportXlsx={() => { const keys = filteredValues.length ? Object.keys(filteredValues[0]) : [config.id, config.name]; exportToXlsx(`master-${kind}`, [{ name: config.label, headers: keys, rows: filteredValues.map((r) => keys.map((k) => { const v = r[k]; return typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? v : v == null ? "" : JSON.stringify(v); })) }]); }} /></div><div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3"><input className="h-9 min-w-[200px] flex-1 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" value={searchQuery} onChange={e=>{setSearchQuery(e.target.value);setPage(1);}} placeholder={`Cari ${config.label.toLowerCase()}…`} />{showFacultyCol&&<select aria-label="Filter fakultas" className="h-9 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" value={fakultasFilter} onChange={e=>{setFakultasFilter(e.target.value);setPage(1);}}><option value="ALL">Semua fakultas</option>{fakultasList.map(f=><option key={f.id_fakultas} value={String(f.id_fakultas)}>{f.nama_fakultas}</option>)}</select>}</div>{error&&<p role="alert" className="m-4 rounded-[12px] bg-terracotta-container p-3 text-sm font-medium text-terracotta-text">{error}</p>}<div className="overflow-x-auto"><table className="w-full min-w-[360px] text-left text-sm"><thead className="bg-surface-low text-xs text-text-muted"><tr><th className="px-4 py-3">ID</th><th className="px-4 py-3">Nama</th>{showFacultyCol&&<th className="px-4 py-3">Fakultas</th>}<th className="px-4 py-3">Aksi</th></tr></thead><tbody>{loading&&<SkeletonTableRows cols={showFacultyCol?4:3} rows={5} />}{!loading&&pagedValues.map((r,i)=><tr key={String(r[config.id]??i)} className="border-t border-border"><td className="px-4 py-3">{String(r[config.id]??"—")}</td><td className="px-4 py-3 font-medium">{String(r[config.name]??"—")}</td>{showFacultyCol&&<td className="px-4 py-3 text-xs text-text-secondary">{String(r.nama_fakultas??(r.id_fakultas!=null?`#${r.id_fakultas}`:r.id_fakultas_induk!=null?`#${r.id_fakultas_induk}`:"—"))}</td>}<td className="px-4 py-3"><Button size="xs" variant="secondary" onClick={()=>setEditingRow(r)}>Edit</Button></td></tr>)}{!loading&&!filteredValues.length&&<tr><td colSpan={showFacultyCol?4:3} className="px-4 py-8 text-center text-text-muted">{values.length?"Tidak ada data yang cocok dengan filter.":"Belum ada data atau endpoint belum terhubung."}</td></tr>}</tbody></table></div><PaginationBar page={page} total={filteredValues.length} pageSize={20} onPageChange={setPage} /></Card>
 <form onSubmit={save} className={`${panel} h-fit space-y-3`}><h2 className="font-[Poppins] font-semibold">Tambah {config.label}</h2><label className="block text-xs font-semibold">Nama</label><input className={field} required value={name} onChange={e=>setName(e.target.value)} placeholder={`Nama ${config.label.toLowerCase()}`} />{(kind==="prodi"||kind==="spot"||kind==="organisasi")&&<><label className="block text-xs font-semibold">Fakultas{kind==="organisasi"?" induk":""}</label><select className={field} required value={fakultasId} onChange={e=>setFakultasId(e.target.value)}><option value="">Pilih fakultas</option>{fakultasList.map(f=><option key={f.id_fakultas} value={f.id_fakultas}>#{f.id_fakultas} — {f.nama_fakultas}</option>)}</select></>}{(kind==="organisasi"||kind==="spot")&&<><label className="block text-xs font-semibold">{kind==="organisasi"?"Nama program kerja":"Patokan lokasi"}</label><input className={field} required value={extra} onChange={e=>setExtra(e.target.value)} placeholder={kind==="organisasi"?"Nama proker":"Contoh: dekat GKB"} /></>}{kind==="organisasi"&&<><label className="block text-xs font-semibold">Rekening tujuan</label><input className={field} required value={rekening} onChange={e=>setRekening(e.target.value)} placeholder="Contoh: BCA 1234567890" /></>}{notice&&<p role="status" className="text-sm font-medium text-brand">{notice}</p>}<Button type="submit" size="sm" disabled={busy}>{busy?"Menyimpan…":"Tambah data"}</Button><p className="text-xs text-text-muted">Pembuatan data menggunakan endpoint Admin sesuai PRD.</p></form></div>
 <ConfirmDialog key={editingRow?String(editingRow[config.id]):"closed"} open={editingRow!==null} title={`Ubah nama ${config.label.toLowerCase()}`} inputLabel="Nama baru" initialValue={editingRow?String(editingRow[config.name]??""):""} confirmLabel="Simpan" busy={busy} onCancel={()=>setEditingRow(null)} onConfirm={(val)=>{void confirmEdit(val);}} />
 </section>;
}

interface UserRow { id_mahasiswa:number; nim:string; nama:string; role:string; email?:string; is_aktif:boolean; nama_prodi?:string; }
export function AdminUsersPage(){
 const {token}=useAuth();const {showToast}=useToast();const [users,setUsers]=useState<UserRow[]>([]);const [page,setPage]=useState(1);const [total,setTotal]=useState(0);const [query,setQuery]=useState("");const [role,setRole]=useState("ALL");const [prodiFilter,setProdiFilter]=useState("ALL");const [statusFilter,setStatusFilter]=useState("ALL");const [loading,setLoading]=useState(true);const [busyId,setBusyId]=useState<number|null>(null);const [confirmTarget,setConfirmTarget]=useState<UserRow|null>(null);const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const load=useCallback(async()=>{if(!token)return;setLoading(true);try{const q=new URLSearchParams({page:String(page),limit:"20"});if(query.trim())q.set("q",query.trim());if(role!=="ALL")q.set("role",role);const r=await api<{data?:UserRow[];total?:number}|UserRow[]>(`/admin/users?${q}`,token);const list=Array.isArray(r)?r:r.data??[];setUsers(list);setTotal(Array.isArray(r)?list.length:(r.total??list.length));setError("");}catch(e){setError(e instanceof Error?e.message:"Gagal memuat pengguna.");}finally{setLoading(false);}},[token,query,role,page]);
 useEffect(()=>{if(!token)return;let active=true;const q=new URLSearchParams({page:String(page),limit:"20"});if(query.trim())q.set("q",query.trim());if(role!=="ALL")q.set("role",role);api<{data?:UserRow[];total?:number}|UserRow[]>(`/admin/users?${q}`,token).then(r=>{if(active){const list=Array.isArray(r)?r:r.data??[];setUsers(list);setTotal(Array.isArray(r)?list.length:(r.total??list.length));setError("");}}).catch((e:Error)=>{if(active)setError(e.message||"Gagal memuat pengguna.");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[token,query,role,page]);
 async function toggle(u:UserRow){if(!token)return;setBusyId(u.id_mahasiswa);setNotice("");try{await api(`/admin/users/${u.id_mahasiswa}/aktif`,token,{method:"PATCH",body:JSON.stringify({is_aktif:!u.is_aktif})});const msg=`Akun ${u.nim} ${u.is_aktif?"dinonaktifkan":"diaktifkan"}.`;setNotice(msg);showToast(msg,"success");await load();}catch(e){const msg=e instanceof Error?e.message:"Gagal mengubah status akun.";setError(msg);showToast(msg,"error");}finally{setBusyId(null);setConfirmTarget(null);}}
 const prodiOptions=Array.from(new Set(users.map(u=>u.nama_prodi).filter((p):p is string=>Boolean(p)))).sort((a,b)=>a.localeCompare(b));
 const filteredUsers=users.filter(u=>{
  const matchesProdi=prodiFilter==="ALL"||u.nama_prodi===prodiFilter;
  const matchesStatus=statusFilter==="ALL"||(statusFilter==="ACTIVE"?u.is_aktif:!u.is_aktif);
  return matchesProdi&&matchesStatus;
 });
 return <section className="space-y-5"><div><p className="text-xs text-text-muted">Admin / Pengguna</p><h1 className={`${title} mt-2`}>Manajemen pengguna</h1><p className="mt-1 text-sm text-text-muted">Cari akun berdasarkan nama, NIM, atau role dan kelola status aktif.</p></div><Card padding="none"><div className="flex flex-wrap items-center gap-2 border-b border-border p-4"><input className="h-9 min-w-[220px] flex-1 rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" value={query} onChange={e=>{setLoading(true);setQuery(e.target.value);setPage(1);}} placeholder="Cari nama atau NIM…"/><select aria-label="Filter role" className="h-9 w-auto min-w-[130px] rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" value={role} onChange={e=>{setLoading(true);setRole(e.target.value);setPage(1);}}><option value="ALL">Semua role</option><option>BUYER</option><option>SELLER</option><option>ADMIN</option></select><select aria-label="Filter program studi" className="h-9 w-auto min-w-[150px] rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" value={prodiFilter} onChange={e=>setProdiFilter(e.target.value)}><option value="ALL">Semua prodi</option>{prodiOptions.map(p=><option key={p} value={p}>{p}</option>)}</select><select aria-label="Filter status" className="h-9 w-auto min-w-[130px] rounded-[10px] border border-border bg-surface px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-container" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="ALL">Semua status</option><option value="ACTIVE">Aktif</option><option value="INACTIVE">Nonaktif</option></select><ExportButtons size="sm" disabled={!filteredUsers.length} onExportCsv={() => { const headers = ["ID Mahasiswa", "NIM", "Nama", "Email", "Program Studi", "Role", "Status"]; const exportRows = filteredUsers.map((u) => [u.id_mahasiswa, u.nim, u.nama, u.email ?? "", u.nama_prodi ?? "", u.role, u.is_aktif ? "Aktif" : "Nonaktif"]); exportToCsv("pengguna-danusgo", headers, exportRows); }} onExportXlsx={() => { const headers = ["ID Mahasiswa", "NIM", "Nama", "Email", "Program Studi", "Role", "Status"]; const exportRows = filteredUsers.map((u) => [u.id_mahasiswa, u.nim, u.nama, u.email ?? "", u.nama_prodi ?? "", u.role, u.is_aktif ? "Aktif" : "Nonaktif"]); exportToXlsx("pengguna-danusgo", [{ name: "Pengguna", headers, rows: exportRows }]); }} /></div>{error&&<p role="alert" className="mx-4 my-2.5 rounded-xl bg-terracotta-container px-3 py-2 text-xs font-medium text-terracotta-text sm:text-sm">{error}</p>}{notice&&<p role="status" className="mx-4 my-2.5 rounded-xl bg-sage px-3 py-2 text-xs font-medium text-brand sm:text-sm">{notice}</p>}<div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="sticky top-0 z-10 bg-surface-low text-xs text-text-muted"><tr>{["Nama","NIM","Program studi","Role","Status","Aksi"].map(h=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody>{loading&&<SkeletonTableRows cols={6} rows={5} />}{!loading&&filteredUsers.map(u=><tr key={u.id_mahasiswa} className="border-t border-border transition-colors hover:bg-surface-low/60"><td className="px-4 py-3 font-semibold">{u.nama}</td><td className="px-4 py-3 tabular-nums">{u.nim}</td><td className="px-4 py-3">{u.nama_prodi??"—"}</td><td className="px-4 py-3"><Badge variant={u.role==="ADMIN"?"info":u.role==="SELLER"?"success":"neutral"}>{u.role}</Badge></td><td className="px-4 py-3"><Badge variant={u.is_aktif?"success":"danger"}>{u.is_aktif?"Aktif":"Nonaktif"}</Badge></td><td className="px-4 py-3"><Button variant={u.is_aktif?"danger":"secondary"} size="xs" disabled={busyId===u.id_mahasiswa} onClick={()=>{ if (u.is_aktif) { setConfirmTarget(u); } else { void toggle(u); } }}>{busyId===u.id_mahasiswa?"Memproses…":u.is_aktif?"Nonaktifkan":"Aktifkan"}</Button></td></tr>)}{!loading&&!filteredUsers.length&&<tr><td colSpan={6} className="px-4 py-8 text-center text-text-muted">Tidak ada pengguna yang cocok.</td></tr>}</tbody></table></div><PaginationBar page={page} total={total} pageSize={20} onPageChange={(p)=>{setLoading(true);setPage(p);}} /></Card><ConfirmDialog open={confirmTarget!==null} title={confirmTarget?`Nonaktifkan akun ${confirmTarget.nama}?`:"Nonaktifkan akun?"} description={confirmTarget?`Pengguna dengan NIM ${confirmTarget.nim} tidak akan dapat masuk sampai diaktifkan kembali.`:undefined} confirmLabel="Ya, nonaktifkan" cancelLabel="Batal" variant="danger" busy={busyId!==null} onCancel={()=>setConfirmTarget(null)} onConfirm={()=>{ if (confirmTarget) void toggle(confirmTarget); }} /></section>;
}

export function QuotaRecommendationPanel(){
 const [product,setProduct]=useState("Semua produk");const [spot,setSpot]=useState("Semua spot");const [hour,setHour]=useState("10.00–12.00");const [page,setPage]=useState(1);const rows=useMemo(()=>[{product:"Es Teh",spot:"Selasar GKB",hour:"10.00–12.00",avg:42,suggest:45},{product:"Risol Mayo",spot:"Kantin Kampus",hour:"11.00–13.00",avg:28,suggest:30},{product:"Nasi Bungkus",spot:"Selasar GKB",hour:"11.00–13.00",avg:36,suggest:40},{product:"Puding",spot:"Lapangan Basket",hour:"15.00–17.00",avg:18,suggest:20}],[]);const filtered=rows.filter(r=>(product==="Semua produk"||r.product===product)&&(spot==="Semua spot"||r.spot===spot)&&(hour==="Semua jam"||r.hour===hour));const paged=filtered.slice((page-1)*20,page*20);
 return <div className="mt-5 space-y-3 rounded-[20px] border border-brand-container bg-brand-container/35 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-[Poppins] font-semibold">Rekomendasi kuota</h3><p className="mt-1 text-xs text-text-muted">Rata-rata penjualan 4 minggu terakhir · saran saja, kuota tidak berubah otomatis.</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant="info">Referensi Kuota</Badge><ExportButtons disabled={!filtered.length} onExportCsv={() => { exportToCsv("rekomendasi-kuota", ["Produk", "Spot", "Jam", "Rata-rata Terjual", "Saran Kuota"], filtered.map((r) => [r.product, r.spot, r.hour, r.avg, r.suggest])); }} onExportXlsx={() => { exportToXlsx("rekomendasi-kuota", [{ name: "Rekomendasi Kuota", headers: ["Produk", "Spot", "Jam", "Rata-rata Terjual", "Saran Kuota"], rows: filtered.map((r) => [r.product, r.spot, r.hour, r.avg, r.suggest]) }]); }} /></div></div><div className="grid gap-2 sm:grid-cols-3"><select className={field} value={product} onChange={e=>{setProduct(e.target.value);setPage(1);}}><option>Semua produk</option>{rows.map(r=><option key={r.product}>{r.product}</option>)}</select><select className={field} value={spot} onChange={e=>{setSpot(e.target.value);setPage(1);}}><option>Semua spot</option>{rows.map(r=><option key={r.spot}>{r.spot}</option>)}</select><select className={field} value={hour} onChange={e=>{setHour(e.target.value);setPage(1);}}><option>Semua jam</option>{rows.map(r=><option key={r.hour}>{r.hour}</option>)}</select></div><div className="overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead className="text-xs text-text-muted"><tr>{["Produk","Spot","Jam","Rata-rata terjual","Saran kuota"].map(h=><th key={h} className="px-3 py-2">{h}</th>)}</tr></thead><tbody>{paged.map((r,i)=><tr key={`${r.product}-${i}`} className="border-t border-brand-container"><td className="px-3 py-3 font-semibold">{r.product}</td><td className="px-3 py-3">{r.spot}</td><td className="px-3 py-3">{r.hour}</td><td className="px-3 py-3">{r.avg} porsi</td><td className="px-3 py-3 font-semibold text-brand">{r.suggest} porsi</td></tr>)}</tbody></table></div><PaginationBar page={page} total={filtered.length} pageSize={20} onPageChange={setPage} /></div>;
}
