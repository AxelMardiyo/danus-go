import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../../components/ui/Icon";
import { useToast } from "../../components/ui/toastContext";
import { useAuth } from "../../contexts/AuthContext";
import { safeFetch, readJsonError } from "../../services/apiClient";
import { register, type RegisterRequest } from "../../services/authService";

type AuthMode = "masuk" | "daftar";
type Faculty = { id_fakultas: number; nama_fakultas: string };
type StudyProgram = { id_prodi: number; nama_prodi: string; id_fakultas: number };

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
const unwrap = <T,>(value: unknown): T[] =>
  Array.isArray(value) ? (value as T[]) : ((value as { data?: T[] })?.data ?? []);

const labelClass = "mb-1.5 block text-xs font-semibold text-text-primary";
const inputClass =
  "h-12 w-full rounded-[12px] border border-border bg-background/70 px-3.5 text-base text-text-primary placeholder:text-text-secondary/60 outline-none transition focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand-container disabled:opacity-55 md:text-sm";

export default function LoginPage() {
  const { login, isLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>("masuk");
  const [loginEmail, setLoginEmail] = useState("");
  const [nim, setNim] = useState("");
  const [nama, setNama] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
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
    safeFetch(`${API_BASE_URL}/master/fakultas`, { headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat fakultas"));
        return unwrap<Faculty>(await res.json());
      })
      .then((items) => {
        if (active) setFaculties(items);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat fakultas.");
      })
      .finally(() => {
        if (active) setLoadingMasters(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== "daftar" || !facultyId) return;
    let active = true;
    safeFetch(`${API_BASE_URL}/master/prodi?id_fakultas=${encodeURIComponent(facultyId)}`, {
      headers: { Accept: "application/json" },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readJsonError(res, "Gagal memuat program studi"));
        return unwrap<StudyProgram>(await res.json());
      })
      .then((items) => {
        if (active) {
          setPrograms(items.filter((item) => Number(item.id_fakultas) === Number(facultyId)));
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat program studi.");
      })
      .finally(() => {
        if (active) setLoadingMasters(false);
      });
    return () => {
      active = false;
    };
  }, [mode, facultyId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      if (mode === "daftar") {
        if (!prodiId) throw new Error("Pilih fakultas dan program studi terlebih dahulu.");
        const cleanEmail = registerEmail.trim().toLowerCase();
        if (!cleanEmail.includes("@")) throw new Error("Masukkan alamat email kampus yang valid.");

        const payload: RegisterRequest = {
          nim: nim.trim(),
          nama: nama.trim(),
          email: cleanEmail,
          no_hp: noHp.trim(),
          id_prodi: Number(prodiId),
          password,
        };
        await register(payload);
        setMode("masuk");
        setLoginEmail(cleanEmail);
        setPassword("");
        setNotice("Pendaftaran berhasil. Silakan masuk dengan email dan kata sandi.");
        showToast("Pendaftaran berhasil! Silakan masuk.", "success");
        return;
      }

      const cleanLoginEmail = loginEmail.trim().toLowerCase();
      if (!cleanLoginEmail.includes("@")) {
        throw new Error("Masukkan alamat email yang valid.");
      }

      const user = await login({ email: cleanLoginEmail, password });
      if (user.role === "ADMIN") navigate("/admin/olap");
      else if (user.role === "SELLER") navigate("/seller");
      else navigate("/");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "daftar"
            ? "Pendaftaran gagal."
            : "Login gagal. Periksa email dan kata sandi.",
      );
    }
  }

  function changeMode(next: AuthMode) {
    setMode(next);
    setError("");
    setNotice("");
    if (next === "daftar") setLoadingMasters(true);
  }

  return (
    <main className="min-h-[100svh] bg-background px-4 py-6 text-text-primary">
      <div className="mx-auto flex min-h-[calc(100svh-3rem)] w-full max-w-[400px] flex-col justify-between">
        <div>
          {/* Brand Header */}
          <header className="flex items-center gap-3 pt-1">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-white shadow-sm">
              <Icon name="store" size={22} />
            </div>
            <div>
              <h1 className="font-[Poppins] text-[28px] font-bold leading-8 tracking-[-0.25px] text-brand">
                DanusGo
              </h1>
              <p className="text-sm font-medium text-text-secondary">
                Jajan enak. Dukung gerak.
              </p>
            </div>
          </header>

          {/* Compact Value Banner */}
          <section className="mt-4 rounded-[20px] bg-brand-container/80 px-4 py-3.5">
            <h2 className="font-[Poppins] text-base font-semibold text-brand">
              Dari kampus, untuk kampus.
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-brand/85">
              Pantau danusan yang buka hari ini dan pesan cepat tanpa antre.
            </p>
          </section>

          {/* Auth Card */}
          <section className="mt-4 rounded-[24px] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
            <div
              className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-surface-low p-1"
              role="tablist"
              aria-label="Mode autentikasi"
            >
              {(["masuk", "daftar"] as AuthMode[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={mode === item}
                  onClick={() => changeMode(item)}
                  className={`min-h-11 rounded-[10px] px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-brand ${
                    mode === item
                      ? "bg-surface text-brand shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {item === "masuk" ? "Masuk" : "Daftar Baru"}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {mode === "masuk" ? (
                <div>
                  <label htmlFor="login-email" className={labelClass}>
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    inputMode="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="nama@student.upnjatim.ac.id"
                    required
                    autoComplete="email"
                    className={inputClass}
                  />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="nim" className={labelClass}>
                        NIM
                      </label>
                      <input
                        id="nim"
                        value={nim}
                        onChange={(e) => setNim(e.target.value)}
                        required
                        autoComplete="off"
                        inputMode="numeric"
                        className={inputClass}
                        placeholder="23081010042"
                      />
                    </div>
                    <div>
                      <label htmlFor="nohp" className={labelClass}>
                        Nomor HP
                      </label>
                      <input
                        id="nohp"
                        type="tel"
                        value={noHp}
                        onChange={(e) => setNoHp(e.target.value)}
                        required
                        autoComplete="tel"
                        className={inputClass}
                        placeholder="08xxxxxxxxxx"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="nama" className={labelClass}>
                      Nama lengkap
                    </label>
                    <input
                      id="nama"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      required
                      autoComplete="name"
                      className={inputClass}
                      placeholder="Nama sesuai data kampus"
                    />
                  </div>

                  <div>
                    <label htmlFor="register-email" className={labelClass}>
                      Email kampus
                    </label>
                    <input
                      id="register-email"
                      type="email"
                      inputMode="email"
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      required
                      autoComplete="email"
                      className={inputClass}
                      placeholder="nama@student.upnjatim.ac.id"
                    />
                  </div>

                  <div>
                    <label htmlFor="faculty" className={labelClass}>
                      Fakultas
                    </label>
                    <select
                      id="faculty"
                      value={facultyId}
                      onChange={(e) => {
                        const next = e.target.value;
                        setFacultyId(next);
                        setPrograms([]);
                        setProdiId("");
                        if (next) setLoadingMasters(true);
                      }}
                      required
                      className={inputClass}
                    >
                      <option value="">
                        {loadingMasters ? "Memuat fakultas…" : "Pilih fakultas"}
                      </option>
                      {faculties.map((f) => (
                        <option key={f.id_fakultas} value={f.id_fakultas}>
                          {f.nama_fakultas}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prodi" className={labelClass}>
                      Program studi
                    </label>
                    <select
                      id="prodi"
                      value={prodiId}
                      onChange={(e) => setProdiId(e.target.value)}
                      required
                      disabled={!facultyId || loadingMasters}
                      className={inputClass}
                    >
                      <option value="">
                        {loadingMasters ? "Memuat prodi…" : "Pilih program studi"}
                      </option>
                      {programs.map((p) => (
                        <option key={p.id_prodi} value={p.id_prodi}>
                          {p.nama_prodi}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="password" className={labelClass}>
                  Kata sandi
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete={mode === "masuk" ? "current-password" : "new-password"}
                    className={`${inputClass} pr-12`}
                    placeholder="Masukkan kata sandi"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-text-secondary transition hover:bg-surface-low hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <Icon name={showPassword ? "eyeOff" : "eye"} size={18} />
                  </button>
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 rounded-[12px] border border-terracotta/30 bg-terracotta-container px-3.5 py-2.5 text-xs font-medium text-terracotta-text"
                >
                  <span>{error}</span>
                  <button
                    type="button"
                    aria-label="Tutup pesan error"
                    onClick={() => setError("")}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-black/5"
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>
              ) : null}

              {notice ? (
                <div
                  role="status"
                  className="rounded-[12px] bg-sage px-3.5 py-2.5 text-xs font-medium text-sage-text"
                >
                  {notice}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isLoading || loadingMasters}
                className="mt-1 min-h-12 w-full rounded-[12px] bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
              >
                {isLoading
                  ? "Memproses…"
                  : mode === "masuk"
                    ? "Masuk"
                    : "Daftar Akun Buyer"}
              </button>

              <p className="pt-0.5 text-center text-xs leading-5 text-text-secondary">
                {mode === "masuk"
                  ? "Masuk menggunakan email dan kata sandi akun DanusGo."
                  : "Akun mahasiswa baru otomatis terdaftar sebagai BUYER."}
              </p>
            </form>
          </section>
        </div>

        <footer className="mt-5 flex items-center justify-center gap-1 text-xs text-text-secondary">
          <span>{mode === "masuk" ? "Belum punya akun DanusGo?" : "Sudah punya akun DanusGo?"}</span>
          <button
            type="button"
            onClick={() => changeMode(mode === "masuk" ? "daftar" : "masuk")}
            className="min-h-11 px-1.5 font-semibold text-brand underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-brand"
          >
            {mode === "masuk" ? "Daftar Baru" : "Masuk"}
          </button>
        </footer>
      </div>
    </main>
  );
}
