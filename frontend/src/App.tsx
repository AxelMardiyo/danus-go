import { BrowserRouter, Routes, Route } from "react-router-dom";

import AdminLayout from "./components/layout/AdminLayout";
import AdminOlapPage from "./pages/admin/AdminOlapPage";
import AdminBenchmarkPage from "./pages/admin/AdminBenchmarkPage";
import { AdminOrganizationsPage, AdminOverviewPage, AdminSettingsPage, AdminStandsPage, AdminTransactionsPage } from "./pages/admin/AdminControlPages";
import LoginPage from "./pages/auth/LoginPage";
import BuyerPage from "./pages/buyer/BuyerPage";
import SellerPage from "./pages/seller/SellerPage";

function NotFound() {
  return <h1>404 - Halaman tidak ditemukan</h1>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route path="/" element={<BuyerPage />} />

        <Route path="/seller" element={<SellerPage />} />

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="ringkasan" element={<AdminOverviewPage />} />
          <Route path="organisasi" element={<AdminOrganizationsPage />} />
          <Route path="stand" element={<AdminStandsPage />} />
          <Route path="transaksi" element={<AdminTransactionsPage />} />
          <Route path="pengaturan" element={<AdminSettingsPage />} />
          <Route path="olap" element={<AdminOlapPage />} />
          <Route path="benchmark" element={<AdminBenchmarkPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
