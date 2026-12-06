import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../../contexts/AuthContext";

type Role = "ADMIN" | "SELLER" | "BUYER";

interface ProtectedRouteProps {
  allowedRoles: Role[];
}

function LoadingScreen() {
  return (
    <main className="grid min-h-[100svh] place-items-center bg-background px-5 text-text-primary">
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-4">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full border-[3px] border-brand-container border-t-brand"
          />
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand font-[Poppins] text-base font-bold text-white shadow-sm">
            D
          </span>
        </div>
        <div className="text-center">
          <p className="font-[Poppins] text-sm font-semibold text-brand">DanusGo</p>
          <p className="mt-0.5 text-xs text-text-secondary">Menyiapkan sesi kamu…</p>
        </div>
      </div>
    </main>
  );
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <LoadingScreen />;

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <main className="grid min-h-[100svh] place-items-center bg-background px-5 text-text-primary">
        <section className="max-w-md rounded-[20px] border border-border bg-surface p-6 text-center shadow-[var(--shadow-card)]">
          <h1 className="font-[Poppins] text-xl font-bold">403 — Akses Ditolak</h1>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Role akunmu tidak memiliki izin untuk membuka halaman ini.
          </p>
          <a
            href="/login"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
          >
            Kembali ke login
          </a>
        </section>
      </main>
    );
  }

  return <Outlet />;
}

export function RoleHomeRedirect({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;

  if (isAuthenticated && user) {
    const target = user.role === "ADMIN" ? "/admin/olap" : user.role === "SELLER" ? "/seller" : "/";
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}
