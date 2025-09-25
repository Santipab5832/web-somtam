// src/pages/owner/OwnerLayout.jsx
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useMemo } from "react";

const menu = [
    { to: "/owner", label: "แดชบอร์ด", exact: true },
    { to: "/owner/products", label: "จัดการสินค้า" },
    { to: "/owner/employees", label: "จัดการพนักงาน" },
    { to: "/owner/customers", label: "จัดการลูกค้า" },
    { to: "/owner/promotions", label: "จัดการโปรโมชัน" },
    { to: "/owner/reports", label: "รายงานยอดขาย" },
];

export default function OwnerLayout() {
    const navigate = useNavigate();

    // พยายามดึงชื่อจาก localStorage ถ้าไม่มีจะเป็น null (จะไม่โชว์ข้อความกวนใจ)
    const currentUserName = useMemo(() => {
        try {
            const raw = localStorage.getItem("somtam_user");
            if (!raw) return null;
            const u = JSON.parse(raw);
            return u?.name || u?.customer_name || null;
        } catch {
            return null;
        }
    }, []);

    function goToCustomer() {
        navigate("/");
    }

    function logout() {
        localStorage.removeItem("somtam_token");
        localStorage.removeItem("somtam_user");
        navigate("/login");
    }

    return (
        <div className="grid min-h-[calc(100vh-4rem)] grid-cols-1 md:grid-cols-12">
            {/* Sidebar */}
            <aside className="hidden md:block md:col-span-3 xl:col-span-2 border-r bg-orange-50/40">
                <div className="px-5 py-4 text-sm font-medium text-gray-600">เมนูเจ้าของร้าน</div>

                <nav className="space-y-2 px-3">
                    {menu.map((m) => (
                        <NavLink
                            key={m.to}
                            to={m.to}
                            end={m.exact}
                            className={({ isActive }) =>
                                [
                                    "block rounded-full px-4 py-2 border transition",
                                    isActive
                                        ? "bg-red-600 text-white border-red-600"
                                        : "bg-white/70 hover:bg-white border-gray-200 text-gray-800",
                                ].join(" ")
                            }
                        >
                            {m.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="px-3 pt-6">
                    <button
                        onClick={goToCustomer}
                        className="w-full rounded-full px-4 py-2 text-left transition border bg-white hover:bg-gray-50"
                    >
                        กลับสู่เมนูลูกค้า
                    </button>
                    <button
                        onClick={logout}
                        className="mt-2 w-full rounded-full px-4 py-2 text-left transition border bg-white hover:bg-gray-50"
                    >
                        ออกจากระบบ
                    </button>

                    {/* แสดงชื่อผู้ใช้แบบสุภาพ ถ้ามีเท่านั้น */}
                    {currentUserName && (
                        <div className="mt-3 px-2 text-xs text-gray-500">
                            เข้าสู่ระบบเป็น: <span className="font-medium">{currentUserName}</span>
                        </div>
                    )}
                </div>
            </aside>

            {/* Main */}
            <main className="md:col-span-9 xl:col-span-10 p-6 min-w-0">
                <Outlet />
            </main>
        </div>
    );
}
