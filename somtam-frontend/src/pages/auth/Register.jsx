import { useState } from "react";
import api from "../../lib/api";

export default function Register() {
    const [name, setName] = useState("");
    const [telephone, setTelephone] = useState("");
    const [email, setEmail] = useState("");     // ไม่จำเป็นต้องกรอกก็ได้
    const [password, setPassword] = useState("");
    const [avatarUrl, setAvatarUrl] = useState("");
    const [loading, setLoading] = useState(false);

    async function onSubmit(e) {
        e.preventDefault();
        if (!name.trim() || !password || (!email && !telephone)) {
            return alert("กรอกชื่อ/รหัสผ่าน และอย่างน้อยอีเมลหรือเบอร์โทร");
        }
        try {
            setLoading(true);
            const r = await api.post("/auth/register", {
                name,
                email: email || null,
                telephone: telephone || null,
                password,
                avatar_url: avatarUrl || null,
            });
            // สมัครแล้ว login ให้เลย
            localStorage.setItem("somtam_token", r.data?.token || "");
            localStorage.setItem("somtam_user", JSON.stringify(r.data?.user || {}));
            alert("สมัครสมาชิกสำเร็จ");
            window.location.href = "/";
        } catch (err) {
            console.error(err);
            alert(err?.response?.data?.message || "สมัครสมาชิกไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen grid place-items-center bg-orange-50">
            <div className="w-[95%] max-w-md rounded-2xl bg-white p-6 shadow">
                <div className="text-center mb-6">
                    <div className="text-2xl font-bold text-red-600">สมัครสมาชิก</div>
                    <div className="text-sm text-gray-500 mt-1">
                        ลงทะเบียนบัญชีลูกค้าเพื่อเริ่มสั่งอาหาร
                    </div>
                </div>

                <form onSubmit={onSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm mb-1">ชื่อ-นามสกุล</label>
                        <input
                            className="w-full h-11 rounded-lg border px-3"
                            placeholder="ชื่อ-นามสกุล"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            autoComplete="name"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm mb-1">อีเมล (ถ้ามี)</label>
                            <input
                                className="w-full h-11 rounded-lg border px-3"
                                placeholder="your@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">เบอร์โทรศัพท์ (ถ้ามี)</label>
                            <input
                                className="w-full h-11 rounded-lg border px-3"
                                placeholder="0812345678"
                                value={telephone}
                                onChange={(e) => setTelephone(e.target.value)}
                                autoComplete="tel"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm mb-1">รหัสผ่าน</label>
                        <input
                            type="password"
                            className="w-full h-11 rounded-lg border px-3"
                            placeholder="อย่างน้อย 6 ตัวอักษร"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="new-password"
                        />
                    </div>

                    <div>
                        <label className="block text-sm mb-1">ลิงก์รูปโปรไฟล์ (ตัวเลือก)</label>
                        <input
                            className="w-full h-11 rounded-lg border px-3"
                            placeholder="https://..."
                            value={avatarUrl}
                            onChange={(e) => setAvatarUrl(e.target.value)}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-11 rounded-full bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-60"
                    >
                        {loading ? "กำลังสมัครสมาชิก..." : "สมัครสมาชิก"}
                    </button>
                </form>

                <div className="mt-4 text-center text-sm">
                    เป็นสมาชิกอยู่แล้ว?{" "}
                    <a
                        href="/login"
                        className="text-red-600 hover:underline font-medium"
                    >
                        เข้าสู่ระบบ
                    </a>
                </div>
            </div>
        </div>
    );
}
