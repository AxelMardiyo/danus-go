import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";

import AdminLayout from "./components/layout/AdminLayout";
import { ProtectedRoute, RoleHomeRedirect } from "./components/auth/ProtectedRoute";
import Button from "./components/ui/Button";
import EmptyState from "./components/ui/EmptyState";
import { ToastProvider } from "./components/ui/Toast";
import AdminOlapPage from "./pages/admin/AdminOlapPage";
import AdminBenchmarkPage from "./pages/admin/AdminBenchmarkPage";
import AdminApplicationsPage from "./pages/admin/AdminApplicationsPage";
import AdminProfilePage from "./pages/admin/AdminProfilePage";
import {
  AdminOrganizationsPage,
  AdminOverviewPage,
  AdminSettingsPage,
  AdminStandsPage,
  AdminTransactionsPage,
} from "./pages/admin/AdminControlPages";
import LoginPage from "./pages/auth/LoginPage";
import BuyerPage from "./pages/buyer/BuyerPage";
import BuyerOrderDetailPage from "./pages/buyer/BuyerOrderDetailPage";
import SellerPage from "./pages/seller/SellerPage";
import { AdminMasterPage, AdminUsersPage, ApplySellerPage, ProfilePage } from "./pages/P2Pages";

const ROUTE_TITLES: [string, string][] = [
  ["/login", "Masuk — DanusGo"],
  ["/pesanan/", "Detail Pesanan — DanusGo"],
  ["/ajukan-seller", "Ajukan Jadi Seller — DanusGo"],
  ["/seller/produk", "Produk Seller — DanusGo"],
  ["/seller/sesi", "Sesi Jualan Seller — DanusGo"],
  ["/seller/kas", "Kas & QRIS Seller — DanusGo"],
  ["/seller", "Portal Seller — DanusGo"],
  ["/profil", "Profil Saya — DanusGo"],
  ["/admin/ringkasan", "Ringkasan Admin — DanusGo"],
  ["/admin/pengajuan", "Pengajuan Seller — DanusGo"],
  ["/admin/master", "Master Data — DanusGo"],
  ["/admin/pengguna", "Manajemen Pengguna — DanusGo"],
  ["/admin/organisasi", "Organisasi — DanusGo"],
  ["/admin/stand", "Moderasi Stand — DanusGo"],
  ["/admin/transaksi", "Transaksi Platform — DanusGo"],
  ["/admin/pengaturan", "Pengaturan Platform — DanusGo"],
  ["/admin/olap", "Analitik OLAP — DanusGo"],
  ["/admin/benchmark", "Bukti Performa — DanusGo"],
  ["/admin/profil", "Profil Admin — DanusGo"],
  ["/admin", "Pusat Kendali Admin — DanusGo"],
  ["/", "Radar Jajanan — DanusGo"],
];

function RouteTitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    const match = ROUTE_TITLES.find(([prefix]) => (prefix === "/" ? pathname === "/" : pathname.startsWith(prefix)));
    document.title = match ? match[1] : "Halaman Tidak Ditemukan — DanusGo";
  }, [pathname]);
  return null;
}

function NotFound() {
  const navigate = useNavigate();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-text-primary">
      <div className="w-full max-w-md">
        <EmptyState
          icon="search"
          title="404 — Halaman tidak ditemukan"
          description="Alamat yang Anda tuju tidak tersedia atau sudah dipindahkan. Kembali ke halaman utama untuk melanjutkan."
          action={
            <Button size="md" onClick={() => navigate("/")}>
              Kembali ke Beranda
            </Button>
          }
        />
      </div>
    </main>
  );
}

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <RouteTitleSync />
        <Routes>
        <Route
          path="/login"
          element={
            <RoleHomeRedirect>
              <LoginPage />
            </RoleHomeRedirect>
          }
        />

        {/* Buyer routes: SELLER tetap boleh menggunakan fitur Buyer. */}
        <Route element={<ProtectedRoute allowedRoles={["BUYER", "SELLER"]} />}>
          <Route path="/" element={<BuyerPage />} />
          <Route path="/pesanan/:id" element={<BuyerOrderDetailPage />} />
          <Route path="/ajukan-seller" element={<ApplySellerPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["SELLER"]} />}>
          <Route path="/seller" element={<SellerPage key="seller-dashboard" />} />
          <Route path="/seller/produk" element={<SellerPage key="seller-products" />} />
          <Route path="/seller/sesi" element={<SellerPage key="seller-sessions" />} />
          <Route path="/seller/kas" element={<SellerPage key="seller-cash" />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["BUYER", "SELLER", "ADMIN"]} />}>
          <Route path="/profil" element={<ProfilePage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="olap" replace />} />
            <Route path="ringkasan" element={<AdminOverviewPage />} />
            <Route path="pengajuan" element={<AdminApplicationsPage />} />
            <Route path="master" element={<AdminMasterPage />} />
            <Route path="pengguna" element={<AdminUsersPage />} />
            <Route path="organisasi" element={<AdminOrganizationsPage />} />
            <Route path="stand" element={<AdminStandsPage />} />
            <Route path="transaksi" element={<AdminTransactionsPage />} />
            <Route path="pengaturan" element={<AdminSettingsPage />} />
            <Route path="olap" element={<AdminOlapPage />} />
            <Route path="benchmark" element={<AdminBenchmarkPage />} />
            <Route path="profil" element={<AdminProfilePage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
