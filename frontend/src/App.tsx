import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import AdminLayout from "./components/layout/AdminLayout";
import { ProtectedRoute, RoleHomeRedirect } from "./components/auth/ProtectedRoute";
import { ToastProvider } from "./components/ui/Toast";
import AdminOlapPage from "./pages/admin/AdminOlapPage";
import AdminBenchmarkPage from "./pages/admin/AdminBenchmarkPage";
import AdminApplicationsPage from "./pages/admin/AdminApplicationsPage";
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

function NotFound() {
  return <h1>404 - Halaman tidak ditemukan</h1>;
}

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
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
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
