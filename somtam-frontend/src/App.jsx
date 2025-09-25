// src/App.jsx
import { Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import Cart from "./pages/Cart";

import CustomerHome from "./pages/CustomerHome";
import EmployeeHome from "./pages/staff/EmployeeHome";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import ProtectedOwnerRoute from "./components/ProtectedOwnerRoute";
import OwnerLayout from "./pages/owner/OwnerLayout";
import OwnerDashboard from "./pages/owner/OwnerDashboard";
import OwnerProducts from "./pages/owner/OwnerProducts";
import OwnerEmployees from "./pages/owner/OwnerEmployees";
import OwnerPromotions from "./pages/owner/OwnerPromotions";
import OwnerReports from "./pages/owner/OwnerReports";
import OwnerCustomers from "./pages/owner/OwnerCustomers";
import OwnerOrders from "./pages/owner/OwnerOrders";

import Checkout from "./pages/Checkout";

import CustomerOrders from "./pages/CustomerOrders";
import CustomerOrderHistory from "./pages/CustomerOrderHistory";

import StaffOrders from "./pages/staff/StaffOrders";
import OrderDetail from "./pages/orders/OrderDetail";
import SalesToday from "./pages/staff/SalesToday";
import ReceiptPrint from "./pages/staff/ReceiptPrint";
import Reserve from "./pages/Reserve";
import ReservationsToday from "./pages/staff/ReservationsToday";

function NotFound() {
  return (
    <div className="p-8">
      <h1 className="text-xl font-semibold mb-2">ไม่พบหน้าเว็บ (404)</h1>
      <a href="/" className="text-red-600 underline">กลับหน้าหลัก</a>
    </div>
  );
}

export default function App() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <Routes>
        {/* ลูกค้า */}
        <Route path="/" element={<CustomerHome />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders" element={<CustomerOrders />} />
        <Route path="/orders/history" element={<CustomerOrderHistory />} />
        <Route path="/orders/:orderId" element={<OrderDetail />} />
        <Route path="/reserve" element={<Reserve />} />

        {/* พนักงาน */}
        <Route path="/staff" element={<EmployeeHome />} />
        <Route path="/staff/orders" element={<StaffOrders />} />
        <Route path="/staff/orders/:orderId" element={<OrderDetail />} />
        <Route path="/staff/sales-today" element={<SalesToday />} />
        <Route path="/staff/receipt/:orderId" element={<ReceiptPrint />} />
        <Route path="/staff/reservations-today" element={<ReservationsToday />} />

        {/* Auth */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* เจ้าของร้าน */}
        <Route
          path="/owner"
          element={
            <ProtectedOwnerRoute>
              <OwnerLayout />
            </ProtectedOwnerRoute>
          }
        >
          <Route index element={<OwnerDashboard />} />
          <Route path="products" element={<OwnerProducts />} />
          <Route path="employees" element={<OwnerEmployees />} />
          <Route path="customers" element={<OwnerCustomers />} />
          <Route path="promotions" element={<OwnerPromotions />} />
          <Route path="reports" element={<OwnerReports />} />
          <Route path="orders" element={<OwnerOrders />} />
          <Route path="/owner/orders/:orderId" element={<OrderDetail />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}
