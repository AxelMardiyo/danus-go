import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { register, type RegisterRequest } from "../../services/authService";

type AuthMode = "masuk" | "daftar";
type Faculty = { id_fakultas: number; nama_fakultas: string };
type StudyProgram = { id_prodi: number; nama_prodi: string; id_fakultas: number };
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
const unwrap = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : ((value as { data?: T[] })?.data ?? []);

export default function LoginPage() {
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>("masuk");
  const [identifier, setIdentifier] = useState("");
  const [nim, setNim] = useState("");
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [noHp, setNoHp] = useState("");
  const [password, setPassword] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [prodiId, setProdiId] = useState("");
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [programs, setPrograms] = useState<StudyProgram[]>([]);
  const [loadingMasters, setLoadingMasters] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (mode !== "daftar") return;
    let active = true;
    setLoadingMasters(true);
    fetch(`${API_BASE_URL}/master/fakultas`, { headers: { Accept: "application/json" } })
      .then(async (res) => { const body = await res.json(); if (!res.ok) throw new Error(body?.error?.message ?? "Gagal memuat fakultas"); return unwrap<Faculty>(body); })
      .then((items) => { if (active) setFaculties(items); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat fakultas."); })
      .finally(() => { if (active) setLoadingMasters(false); });
    return () => { active = false; };
  }, [mode]);

  useEffect(() => {
    if (mode !== "daftar" || !facultyId) { setPrograms([]); setProdiId(""); return; }
    let active = true;
    setLoadingMasters(true);
    fetch(`${API_BASE_URL}/master/prodi?id_fakultas=${encodeURIComponent(facultyId)}`, { headers: { Accept: "application/json" } })
      .then(async (res) => { const body = await res.json(); if (!res.ok) throw new Error(body?.error?.message ?? "Gagal memuat program studi"); return unwrap<StudyProgram>(body); })
      .then((items) => { if (active) setPrograms(items.filter((item) => Number(item.id_fakultas) === Number(facultyId))); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat program studi."); })
      .finally(() => { if (active) setLoadingMasters(false); });
    return () => { active = false; };
  }, [mode, facultyId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    try {
      if (mode === "daftar") {
        if (!prodiId) throw new Error("Pilih fakultas dan program studi terlebih dahulu.");
        const payload: RegisterRequest = { nim: nim.trim(), nama: nama.trim(), email: email.trim(), no_hp: noHp.trim(), id_prodi: Number(prodiId), password };
        await register(payload);
        setMode("masuk"); setIdentifier(email.trim()); setPassword("");
        setNotice("Pendaftaran berhasil. Silakan masuk menggunakan email atau NIM dan kata sandi.");
        return;
      }
      const user = await login({ identifier: identifier.trim(), password });
      if (user.role === "ADMIN") navigate("/admin/olap"); else if (user.role === "SELLER") navigate("/seller"); else navigate("/");
    } catch (err) { setError(err instanceof Error ? err.message : mode === "daftar" ? "Pendaftaran gagal." : "Login gagal. Periksa kembali akunmu."); }
  }

  function changeMode(next: AuthMode) { setMode(next); setError(""); setNotice(""); }

  const fieldClass = "mt-0.5 min-h-9 w-full bg-transparent text-[13px] text-[#1C2B27] outline-none placeholder:text-[#8A9690]";
  const fieldWrap = "rounded-[12px] border border-[#E5E2DD] bg-[#F3F0EB] px-3.5 py-2.5 focus-within:border-[#52625D] focus-within:ring-2 focus-within:ring-[#D5E6E0]";
  return (
    <main className="min-h-[100svh] bg-[#FAF7F2] px-5 pt-10 pb-6 text-[#1C2B27] sm:px-6">
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-[390px] flex-col">
        <header className="pt-1"><p className="text-[12px] font-medium text-[#52625D]">Selamat datang di</p><h1 className="mt-1 text-[30px] font-bold leading-[1.12]">DanusGo</h1><p className="mt-2 text-[14px] font-medium">Jajan enak. Dukung gerak.</p></header>
        <section className="mt-5 rounded-[20px] bg-[#D5E6E0] px-4 py-5"><p className="text-[18px] font-semibold">Dari kampus, untuk kampus.</p><p className="mt-1.5 text-[13px] leading-[1.55] text-[#52625D]">Temukan jajanan favorit sambil mendukung kegiatan organisasi mahasiswa.</p></section>
        <section className="mt-5 rounded-[20px] border border-[#E5E2DD] bg-white p-4 shadow-sm">
          <div className="grid grid-cols-2 rounded-[12px] bg-[#F3F0EB] p-1" role="tablist" aria-label="Mode autentikasi">
            {(["masuk", "daftar"] as AuthMode[]).map((item) => <button key={item} type="button" role="tab" aria-selected={mode === item} onClick={() => changeMode(item)} className={`min-h-11 rounded-[9px] px-3 text-[14px] font-semibold ${mode === item ? "bg-[#D5E6E0]" : "text-[#52625D] hover:bg-white"}`}>{item === "masuk" ? "Masuk" : "Daftar"}</button>)}
          </div>
          <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
            {mode === "masuk" ? <div className={fieldWrap}><label htmlFor="identifier" className="block text-[11px] font-medium text-[#52625D]">Email atau NIM</label><input id="identifier" type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="email kampus atau NIM" required autoComplete="username" className={fieldClass}/></div> : <>
              <div className={fieldWrap}><label htmlFor="nim" className="block text-[11px] font-medium text-[#52625D]">NIM</label><input id="nim" value={nim} onChange={(e) => setNim(e.target.value)} required autoComplete="off" inputMode="numeric" className={fieldClass} placeholder="NIM mahasiswa"/></div>
              <div className={fieldWrap}><label htmlFor="nama" className="block text-[11px] font-medium text-[#52625D]">Nama lengkap</label><input id="nama" value={nama} onChange={(e) => setNama(e.target.value)} required autoComplete="name" className={fieldClass} placeholder="Nama sesuai data kampus"/></div>
              <div className={fieldWrap}><label htmlFor="email" className="block text-[11px] font-medium text-[#52625D]">Email</label><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={fieldClass} placeholder="email kampus"/></div>
              <div className={fieldWrap}><label htmlFor="nohp" className="block text-[11px] font-medium text-[#52625D]">Nomor HP</label><input id="nohp" type="tel" value={noHp} onChange={(e) => setNoHp(e.target.value)} required autoComplete="tel" className={fieldClass} placeholder="08xxxxxxxxxx"/></div>
              <div className={fieldWrap}><label htmlFor="faculty" className="block text-[11px] font-medium text-[#52625D]">Fakultas</label><select id="faculty" value={facultyId} onChange={(e) => setFacultyId(e.target.value)} required className={fieldClass}><option value="">{loadingMasters ? "Memuat fakultas…" : "Pilih fakultas"}</option>{faculties.map((f) => <option key={f.id_fakultas} value={f.id_fakultas}>{f.nama_fakultas}</option>)}</select></div>
              <div className={fieldWrap}><label htmlFor="prodi" className="block text-[11px] font-medium text-[#52625D]">Program studi</label><select id="prodi" value={prodiId} onChange={(e) => setProdiId(e.target.value)} required disabled={!facultyId || loadingMasters} className={fieldClass}><option value="">{loadingMasters ? "Memuat prodi…" : "Pilih program studi"}</option>{programs.map((p) => <option key={p.id_prodi} value={p.id_prodi}>{p.nama_prodi}</option>)}</select></div>
            </>}
            <div className={fieldWrap}><label htmlFor="password" className="block text-[11px] font-medium text-[#52625D]">Kata sandi</label><div className="flex items-center gap-2"><input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === "masuk" ? "current-password" : "new-password"} className={fieldClass} placeholder="Kata sandi"/><button type="button" onClick={() => setShowPassword((v) => !v)} className="min-h-11 shrink-0 px-1 text-[12px] font-semibold text-[#52625D] underline-offset-2 hover:underline">{showPassword ? "Sembunyikan" : "Lihat"}</button></div></div>
            {error && <p role="alert" className="rounded-[10px] bg-[#FCE8E3] px-3 py-2.5 text-[12px] text-[#9C3218]">{error}</p>}{notice && <p role="status" className="rounded-[10px] bg-[#F3F0EB] px-3 py-2.5 text-[12px] text-[#52625D]">{notice}</p>}
            <button type="submit" disabled={isLoading || loadingMasters} className="mt-1 min-h-12 w-full rounded-[12px] bg-[#1C2B27] px-4 text-[14px] font-semibold text-white disabled:opacity-60">{isLoading ? "Memproses…" : mode === "masuk" ? "Masuk ke DanusGo" : "Buat akun Buyer"}</button>
            <p className="pt-1 text-center text-[11px] text-[#52625D]">Akun baru terdaftar dengan role BUYER.</p>
          </form>
        </section>
        <footer className="mt-auto pt-6 pb-1 text-[11px] text-[#8A9690]">Dengan masuk, kamu menyetujui ketentuan layanan dan kebijakan privasi DanusGo.</footer>
      </div>
    </main>
  );
}
