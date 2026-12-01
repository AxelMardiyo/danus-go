import { BrowserRouter, Routes, Route } from "react-router-dom";

import AdminLayout from "./components/layout/AdminLayout";
import AdminOlapPage from "./pages/admin/AdminOlapPage";
import AdminBenchmarkPage from "./pages/admin/AdminBenchmarkPage";
import LoginPage from "./pages/auth/LoginPage";

function BuyerPage() {
  return <h1>Dashboard Buyer</h1>;
}

function SellerPage() {
  return <h1>Dashboard Seller</h1>;
}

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
          <Route index element={<AdminOlapPage />} />
          <Route path="olap" element={<AdminOlapPage />} />
          <Route path="benchmark" element={<AdminBenchmarkPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
