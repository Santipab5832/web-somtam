// src/pages/owner/OwnerCustomers.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../../lib/api";
import { toImageUrl } from "../../lib/imageUrl";
import {
    fetchCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    genCustomerId,
} from "../../services/customers";

// Modal ง่ายๆ
function Dialog({ open, onClose, title, children }) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
            <div className="absolute inset-x-0 top-10 mx-auto w-[95%] max-w-2xl rounded-2xl bg-white shadow-xl">
                <div className="flex items-center justify-between px-5 py-4 border-b">
                    <div className="font-semibold">{title}</div>
                    <button className="rounded-full border px-3 py-1 hover:bg-gray-50" onClick={onClose}>
                        ปิด
                    </button>
                </div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

export default function OwnerCustomers() {
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [q, setQ] = useState("");

    const empty = {
        id: genCustomerId(),
        name: "",
        tel: "",
        email: "",
        password: "",
        confirm: "",
        image_url: "",
    };
    const [editing, setEditing] = useState(null); // id ที่กำลังแก้ / null = create
    const [form, setForm] = useState(empty);
    const [open, setOpen] = useState(false);

    async function load() {
        try {
            setLoading(true);
            const rows = await fetchCustomers();
            setList(rows);
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "โหลดรายการลูกค้าไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => {
        const kw = q.trim().toLowerCase();
        if (!kw) return list;
        return list.filter((c) =>
            (c.name || "").toLowerCase().includes(kw) ||
            (c.id || "").toLowerCase().includes(kw) ||
            (c.email || "").toLowerCase().includes(kw) ||
            (String(c.tel) || "").includes(kw)
        );
    }, [list, q]);

    function openCreate() {
        setEditing(null);
        setForm({ ...empty, id: genCustomerId() });
        setOpen(true);
    }

    function openEdit(c) {
        setEditing(c.id);
        setForm({
            id: c.id,
            name: c.name || "",
            tel: c.tel || "",
            email: c.email || "",
            image_url: c.image_url || "",
            password: "",   // ไม่แสดงของเดิม
            confirm: "",
        });
        setOpen(true);
    }

    async function handleSave(e) {
        e.preventDefault();
        const clean = {
            id: (form.id || "").trim(),
            name: (form.name || "").trim(),
            tel: (form.tel || "").trim(),
            email: (form.email || "").trim(),
            password: (form.password || "").trim(), // optional ตอนแก้ไข
            image_url: (form.image_url || "").trim(),
        };
        const confirm = (form.confirm || "").trim();

        if (!clean.id || !/^Cus\d{2}$/i.test(clean.id)) {
            return alert('รหัสลูกค้าไม่ถูกต้อง (เช่น "Cus01")');
        }
        if (!clean.name) return alert("กรุณากรอกชื่อลูกค้า");
        if (!clean.email) return alert("กรุณากรอกอีเมล");
        if (clean.tel && !/^\d{9,10}$/.test(clean.tel)) return alert("เบอร์โทรควรเป็นตัวเลข 9-10 หลัก");

        // กฎรหัสผ่าน:
        if (!editing) {
            // เพิ่มใหม่ → ต้องมีรหัสผ่าน
            if (!clean.password) return alert("กรุณากรอกรหัสผ่าน");
        }
        // ถ้ากรอกมาทั้งตอนเพิ่ม/แก้ไข ต้องตรงกับยืนยัน
        if (clean.password || confirm) {
            if (clean.password.length < 6) return alert("รหัสผ่านอย่างน้อย 6 ตัวอักษร");
            if (clean.password !== confirm) return alert("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");
        }

        try {
            if (editing) {
                // ส่ง password ไปเฉพาะเวลาที่กรอกจริง (service จะ map ให้)
                await updateCustomer(editing, clean);
            } else {
                await createCustomer(clean);
            }
            setOpen(false);
            await load();
        } catch (e) {
            console.error(e);
            const issues = e?.response?.data?.issues;
            const msg = e?.response?.data?.message || e.message || "บันทึกไม่สำเร็จ";
            if (issues?.length) {
                alert(msg + "\n\n" + issues.map(it => `- ${it.path?.join('.') || ''} : ${it.message}`).join("\n"));
            } else {
                alert(msg);
            }
        }
    }

    async function handleDelete(c) {
        if (!confirm(`ลบลูกค้า "${c.name}" ?`)) return;
        try {
            await deleteCustomer(c.id);
            await load();
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ลบลูกค้าไม่สำเร็จ");
        }
    }

    // อัปโหลดรูป → ได้ URL กลับมา
    async function uploadImage(file) {
        const fd = new FormData();
        fd.append("file", file);
        const r = await api.post("/uploads/image", fd, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return r.data?.url;
    }

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xl font-semibold">จัดการลูกค้า</div>
                <div className="flex gap-2">
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="ค้นหาชื่อ/รหัส/อีเมล/เบอร์…"
                        className="h-10 w-64 rounded-full border px-4"
                    />
                    <button
                        onClick={openCreate}
                        className="rounded-full bg-red-600 text-white px-4 h-10 hover:bg-red-700"
                    >
                        + เพิ่มลูกค้า
                    </button>
                </div>
            </div>

            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">รหัส</th>
                            <th className="px-4 py-3 text-left">ลูกค้า</th>
                            <th className="px-4 py-3 text-left">ติดต่อ</th>
                            <th className="px-4 py-3 text-right">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-500">กำลังโหลด…</td></tr>
                        ) : filtered.length === 0 ? (
                            <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-500">ไม่มีข้อมูล</td></tr>
                        ) : (
                            filtered.map((c) => (
                                <tr key={c.id} className="border-t">
                                    <td className="px-4 py-3">{c.id}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <img
                                                src={toImageUrl(c.image_url) || "https://placehold.co/64x64?text=No+Img"}
                                                className="h-12 w-12 rounded-full object-cover border"
                                                alt=""
                                            />
                                            <div>
                                                <div className="font-medium">{c.name || "-"}</div>
                                                <div className="text-xs text-gray-500">{c.email || "-"}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">{c.tel || "-"}</td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => openEdit(c)}
                                                className="rounded-full border px-3 h-8 hover:bg-gray-50"
                                            >
                                                แก้ไข
                                            </button>
                                            <button
                                                onClick={() => handleDelete(c)}
                                                className="rounded-full bg-red-600 text-white px-3 h-8 hover:bg-red-700"
                                            >
                                                ลบ
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal ฟอร์มลูกค้า */}
            <Dialog open={open} onClose={() => setOpen(false)} title={editing ? "แก้ไขลูกค้า" : "เพิ่มลูกค้า"}>
                <form className="space-y-4" onSubmit={handleSave}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">รหัสลูกค้า</label>
                            <input
                                value={form.id}
                                onChange={(e) => setForm({ ...form, id: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น Cus01"
                                disabled={!!editing}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm mb-1">ชื่อลูกค้า</label>
                            <input
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="ชื่อ-นามสกุล"
                                required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">อีเมล</label>
                            <input
                                type="email"
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="name@example.com"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">เบอร์โทร</label>
                            <input
                                value={form.tel}
                                onChange={(e) => setForm({ ...form, tel: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น 0812345678"
                            />
                        </div>
                        <div className="hidden md:block" />
                    </div>

                    {/* รหัสผ่าน (แสดงเสมอ) */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">
                                รหัสผ่าน {editing && <span className="text-gray-500">(เว้นว่างหากไม่เปลี่ยน)</span>}
                            </label>
                            <input
                                type="password"
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder={editing ? "ใส่ถ้าต้องการเปลี่ยน" : "ตั้งรหัสผ่าน"}
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">ยืนยันรหัสผ่าน</label>
                            <input
                                type="password"
                                value={form.confirm}
                                onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="พิมพ์รหัสผ่านอีกครั้ง"
                            />
                        </div>
                        <div className="hidden md:block" />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm mb-1">รูปโปรไฟล์</label>
                            <div className="space-y-2">
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="block w-full text-sm"
                                    onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        try {
                                            const url = await uploadImage(file);
                                            setForm((f) => ({ ...f, image_url: url || f.image_url }));
                                        } catch (err) {
                                            console.error(err);
                                            alert(err?.response?.data?.message || "อัปโหลดรูปไม่สำเร็จ");
                                        }
                                    }}
                                />
                                <div className="text-xs text-gray-500">หรือใส่ลิงก์รูปภาพ (URL)</div>
                                <input
                                    value={form.image_url}
                                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                                    className="w-full rounded-lg border px-3 h-10"
                                    placeholder="https://..."
                                />
                            </div>
                        </div>
                        <div className="flex items-end">
                            <img
                                src={toImageUrl(form.image_url) || "https://placehold.co/80x80?text=Avatar"}
                                className="h-20 w-20 rounded-full object-cover border"
                                alt=""
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="rounded-full border px-4 h-10 hover:bg-gray-50"
                        >
                            ยกเลิก
                        </button>
                        <button
                            type="submit"
                            className="rounded-full bg-red-600 text-white px-4 h-10 hover:bg-red-700"
                        >
                            บันทึก
                        </button>
                    </div>
                </form>
            </Dialog>
        </div>
    );
}
