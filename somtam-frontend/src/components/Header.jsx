// src/components/Header.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { getCartCount, clearAllCartLocals } from "../services/carts";

/* helpers */
function normalizeRole(raw) {
  const r = String(raw || "").toUpperCase();
  if (r === "EMPLOYEE") return "STAFF";
  if (["STAFF", "OWNER", "CUSTOMER"].includes(r)) return r;
  return "GUEST";
}
function readRoleFromStorage() {
  const r1 = (localStorage.getItem("somtam_role") || "").toUpperCase();
  let r2 = "";
  try { r2 = (JSON.parse(localStorage.getItem("auth") || "null")?.user?.role || "").toUpperCase(); } catch { }
  return normalizeRole(r1 || r2);
}
function readNameFromStorage() {
  try {
    return (
      JSON.parse(localStorage.getItem("auth") || "null")?.user?.name ||
      localStorage.getItem("somtam_user_name") ||
      ""
    );
  } catch {
    return localStorage.getItem("somtam_user_name") || "";
  }
}

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState(readNameFromStorage());
  const [role, setRole] = useState(readRoleFromStorage());
  const [cartCount, setCartCount] = useState(0);

  const isAuthed = !!localStorage.getItem("somtam_token");

  function logout() {
    localStorage.removeItem("somtam_token");
    localStorage.removeItem("somtam_role");
    localStorage.removeItem("somtam_user_name");
    try { localStorage.removeItem("auth"); } catch { }
    clearAllCartLocals();
    window.dispatchEvent(new Event("auth:updated"));
    navigate("/login");
  }

  useEffect(() => {
    setRole(readRoleFromStorage());
    setName(readNameFromStorage());
    const handleCart = () => setCartCount(getCartCount());
    const handleAuth = () => {
      setRole(readRoleFromStorage());
      setName(readNameFromStorage());
      setCartCount(getCartCount());
    };
    window.addEventListener("cart:changed", handleCart);
    window.addEventListener("auth:updated", handleAuth);
    handleCart();
    return () => {
      window.removeEventListener("cart:changed", handleCart);
      window.removeEventListener("auth:updated", handleAuth);
    };
  }, [location.pathname]);

  function NavByRole() {
    if (role === "CUSTOMER" || role === "GUEST") {
      return (
        <>
          <Link to="/" className="hover:opacity-90">หน้าหลัก</Link>
          <Link to="/orders" className="hover:opacity-90">คำสั่งซื้อ</Link>
          <Link to="/reserve" className="hover:opacity-90">จองโต๊ะ</Link>
          <Link to="/orders/history" className="hover:opacity-90">ประวัติการสั่งซื้อ</Link>
        </>
      );
    }
    if (role === "STAFF") {
      return (
        <>
          <Link to="/" className="hover:opacity-90">หน้าหลัก</Link>
          <Link to="/orders" className="hover:opacity-90">คำสั่งซื้อ</Link>
          <Link to="/staff/orders" className="hover:opacity-90">ออเดอร์</Link>
          <Link to="/staff/sales-today" className="hover:opacity-90">ประวัติการขายวันนี้</Link>
          {/* เปลี่ยนปลายทาง “จองโต๊ะ” ของพนักงานให้ไปหน้า overview/จัดการ */}
          <Link to="/staff/reservations-today" className="hover:opacity-90">จองโต๊ะ</Link>
        </>
      );
    }
    if (role === "OWNER") {
      return (
        <>
          <Link to="/" className="hover:opacity-90">หน้าหลัก</Link>
          <Link to="/owner" className="hover:opacity-90">Owner</Link>
          <Link to="/orders" className="hover:opacity-90">คำสั่งซื้อ</Link>
          <Link to="/staff/orders" className="hover:opacity-90">ออเดอร์</Link>
          {/* เจ้าของยังเข้าหน้าจองโต๊ะ (ลูกค้า) ได้ตามเดิม */}
          <Link to="/reserve" className="hover:opacity-90">จองโต๊ะ</Link>
        </>
      );
    }
    return null;
  }

  return (
    <header className="sticky top-0 z-30 bg-red-600 text-white">
      <div className="mx-auto max-w-7xl h-16 px-4 flex items-center justify-between">
        <Link to="/" className="font-semibold text-lg">E-PAN TAMTAK</Link>

        <nav className="ml-6 hidden md:flex items-center gap-16">
          <div className="flex items-center gap-6">
            <NavByRole />
          </div>
        </nav>

        <div className="flex items-center gap-3">
          {/* ตะกร้า: แสดงทุกบทบาท */}
          <Link
            to="/cart"
            className="relative rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20"
            title="ตะกร้า"
          >
            🛒
            {cartCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-yellow-300 text-red-600 text-xs rounded-full px-1.5">
                {cartCount}
              </span>
            )}
          </Link>

          {isAuthed ? (
            <div className="flex items-center gap-3">
              <span className="text-sm opacity-90">{name || role}</span>
              <button onClick={logout} className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20">
                ออกจากระบบ
              </button>
            </div>
          ) : (
            <Link to="/login" className="rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20">
              เข้าสู่ระบบ
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
