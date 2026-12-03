import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";

type AuthMode = "masuk" | "daftar";

export default function LoginPage() {
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>("masuk");
  const [identifier, setIdentifier] = useState("");
  const [nim, setNim] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    // Endpoint pendaftaran belum tersedia pada authService; jangan mengirim
    // request registrasi palsu ke endpoint login.
    if (mode === "daftar") {
      setNotice("Pendaftaran akun belum tersedia melalui frontend. Gunakan akun kampus yang sudah terdaftar atau hubungi panitia.");
      return;
    }

    try {
      const user = await login({ identifier: identifier.trim(), password });

      if (user.role === "ADMIN") navigate("/admin/olap");
      else if (user.role === "SELLER") navigate("/seller");
      else navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal. Periksa kembali akunmu.");
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setNotice("");
  }

  return (
    <main className="min-h-[100svh] bg-[#FAF7F2] px-5 pt-10 pb-6 text-[#1C2B27] sm:px-6 sm:pt-10">
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-[390px] flex-col">
        <header className="pt-1">
          <p className="text-[12px] font-medium tracking-[0.02em] text-[#52625D]">Selamat datang di</p>
          <h1 className="mt-1 text-[30px] font-bold leading-[1.12] tracking-[-0.04em]">DanusGo</h1>
          <p className="mt-2 text-[14px] font-medium text-[#1C2B27]">Jajan enak. Dukung gerak.</p>
        </header>

        <section className="mt-5 rounded-[20px] bg-[#D5E6E0] px-4 py-5">
          <p className="text-[18px] font-semibold leading-6 tracking-[-0.02em]">Dari kampus, untuk kampus.</p>
          <p className="mt-1.5 max-w-[290px] text-[13px] leading-[1.55] text-[#52625D]">Temukan jajanan favorit sambil mendukung kegiatan organisasi mahasiswa.</p>
        </section>

        <section className="mt-5 rounded-[20px] border border-[#E5E2DD] bg-white p-4 shadow-[0_2px_12px_rgba(28,43,39,0.04)]">
          <div className="grid grid-cols-2 rounded-[12px] bg-[#F3F0EB] p-1" role="tablist" aria-label="Mode autentikasi">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "masuk"}
              onClick={() => changeMode("masuk")}
              className={`min-h-11 rounded-[9px] px-3 text-[14px] font-semibold transition-colors ${mode === "masuk" ? "bg-[#D5E6E0] text-[#1C2B27]" : "text-[#52625D] hover:bg-white"}`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "daftar"}
              onClick={() => changeMode("daftar")}
              className={`min-h-11 rounded-[9px] px-3 text-[14px] font-semibold transition-colors ${mode === "daftar" ? "bg-[#D5E6E0] text-[#1C2B27]" : "text-[#52625D] hover:bg-white"}`}
            >
              Daftar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
            <div className="rounded-[12px] border border-[#E5E2DD] bg-[#F3F0EB] px-3.5 py-2.5 focus-within:border-[#52625D] focus-within:ring-2 focus-within:ring-[#D5E6E0]">
              <label htmlFor="campus-email" className="block text-[11px] font-medium text-[#52625D]">
                Email kampus
              </label>
              <input
                id="campus-email"
                type="email"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder="nadia@student.upnjatim.ac.id"
                required
                autoComplete="username"
                className="mt-0.5 min-h-6 w-full bg-transparent text-[13px] text-[#1C2B27] outline-none placeholder:text-[#8A9690]"
              />
            </div>

            <div className="rounded-[12px] border border-[#E5E2DD] bg-[#F3F0EB] px-3.5 py-2.5 focus-within:border-[#52625D] focus-within:ring-2 focus-within:ring-[#D5E6E0]">
              <label htmlFor="student-nim" className="block text-[11px] font-medium text-[#52625D]">
                NIM
              </label>
              <input
                id="student-nim"
                type="text"
                value={nim}
                onChange={(event) => setNim(event.target.value)}
                placeholder="23081010042"
                autoComplete="off"
                inputMode="numeric"
                required={mode === "masuk"}
                className="mt-0.5 min-h-6 w-full bg-transparent text-[13px] text-[#1C2B27] outline-none placeholder:text-[#8A9690]"
              />
            </div>

            <div className="rounded-[12px] border border-[#E5E2DD] bg-[#F3F0EB] px-3.5 py-2.5 focus-within:border-[#52625D] focus-within:ring-2 focus-within:ring-[#D5E6E0]">
              <label htmlFor="password" className="block text-[11px] font-medium text-[#52625D]">
                Kata sandi
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••••"
                  required
                  autoComplete={mode === "masuk" ? "current-password" : "new-password"}
                  className="mt-0.5 min-h-6 w-full bg-transparent text-[13px] text-[#1C2B27] outline-none placeholder:text-[#8A9690]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="min-h-11 shrink-0 px-1 text-[12px] font-semibold text-[#52625D] underline-offset-2 hover:underline"
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                >
                  {showPassword ? "Sembunyikan" : "Lihat"}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-[10px] bg-[#FCE8E3] px-3 py-2.5 text-[12px] leading-5 text-[#9C3218]">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="rounded-[10px] bg-[#F3F0EB] px-3 py-2.5 text-[12px] leading-5 text-[#52625D]">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="mt-1 min-h-12 w-full rounded-[12px] bg-[#1C2B27] px-4 text-[14px] font-semibold text-white transition hover:bg-[#30443D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5E6E0] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            >
              {isLoading ? "Memproses..." : mode === "masuk" ? "Masuk ke DanusGo" : "Periksa pendaftaran"}
            </button>

            <p className="pt-1 text-center text-[11px] leading-[1.5] text-[#52625D]">
              Gunakan akun <span className="font-semibold">@student.upnjatim.ac.id</span>
            </p>
          </form>
        </section>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/seller")}
            className="min-h-11 rounded-[12px] bg-white px-3 text-[12px] font-semibold text-[#1C2B27] transition hover:bg-[#F3F0EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5E6E0]"
          >
            Portal panitia
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/olap")}
            className="min-h-11 rounded-[12px] bg-white px-3 text-[12px] font-semibold text-[#1C2B27] transition hover:bg-[#F3F0EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5E6E0]"
          >
            Portal admin
          </button>
        </div>

        <footer className="mt-auto pt-6 pb-1 text-[11px] leading-[1.55] text-[#8A9690]">Dengan masuk, kamu menyetujui ketentuan layanan dan kebijakan privasi DanusGo.</footer>
      </div>
    </main>
  );
}
