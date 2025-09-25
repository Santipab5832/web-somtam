// src/pages/auth/Login.jsx
import { useState } from "react";
import api from "../../lib/api";
import { useNavigate } from "react-router-dom";

export default function Login() {
    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const navigate = useNavigate();

    async function handleSubmit(e) {
        e.preventDefault();
        if (!login.trim() || !password.trim()) {
            alert("username และ password จำเป็น");
            return;
        }

        try {
            setBusy(true);

            // ✅ คง endpoint/ payload แบบเดิมของคุณ
            const r = await api.post("/auth/login-any", {
                login: login.trim(),
                password: password.trim(),
            });

            const { token, user } = r.data || {};
            const role = String(user?.role || "").toUpperCase();

            if (!token || !role) {
                alert("ไม่สามารถเข้าสู่ระบบได้");
                return;
            }

            // ชื่อแสดงผล (รองรับหลายฟิลด์)
            const displayName =
                user.name ||
                user.Customer_name ||
                user.Employee_name ||
                user.username ||
                "";

            // ✅ เก็บข้อมูลลง localStorage เหมือนเดิม แต่แก้บั๊ก role
            localStorage.setItem("somtam_token", token);
            localStorage.setItem("somtam_role", role);
            localStorage.setItem("somtam_user_name", displayName);

            // ✅ ลูกค้าต้องมี somtam_user_id
            if (role === "CUSTOMER") {
                const cid = user.Customer_id || user.customer_id || user.id;
                if (cid) localStorage.setItem("somtam_user_id", cid);
            } else {
                localStorage.removeItem("somtam_user_id");
            }

            // กันตะกร้าค้างจาก session ก่อนหน้า
            localStorage.removeItem("somtam_cart_id");

            // นำทาง
            if (role === "OWNER") {
                navigate("/owner", { replace: true });
            } else {
                navigate("/", { replace: true });
            }

            // ให้ Header อ่านค่าใหม่ (เพราะมันอ่าน localStorage ตอน mount)
            window.location.reload();
        } catch (err) {
            console.error(err);
            alert(err?.response?.data?.message || "ไม่พบผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="min-h-[calc(100vh-4rem)] grid place-items-center p-4">
            <form onSubmit={handleSubmit} className="w-full max-w-md rounded-2xl border p-6 space-y-4">
                <h1 className="text-xl font-semibold">เข้าสู่ระบบ</h1>

                <div>
                    <label className="block text-sm mb-1">อีเมลหรือเบอร์โทร</label>
                    <input
                        value={login}
                        onChange={(e) => setLogin(e.target.value)}
                        className="w-full rounded-lg border px-3 h-11"
                        placeholder="you@example.com หรือ 08xxxxxxxx"
                    />
                </div>

                <div>
                    <label className="block text-sm mb-1">รหัสผ่าน</label>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border px-3 h-11"
                        placeholder="••••••••"
                    />
                </div>

                <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-full bg-red-600 text-white h-11 hover:bg-red-700 disabled:opacity-60"
                >
                    {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
                </button>

                <div className="text-sm text-center text-gray-600">
                    ยังไม่ได้สมัครสมาชิก?{" "}
                    <a href="/register" className="text-red-600 hover:underline">สมัครสมาชิก</a>
                </div>
            </form>
        </div>
    );
}
