// src/pages/owner/OwnerProducts.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../../lib/api";
import { toImageUrl } from "../../lib/imageUrl";
import {
    fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    genProductId,
} from "../../services/products";

// Modal แบบง่าย ๆ ในไฟล์เดียว
function Dialog({ open, onClose, children, title }) {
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

export default function OwnerProducts() {
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [q, setQ] = useState("");

    // ฟอร์ม
    const empty = {
        id: genProductId(),
        name: "",
        price: 0,
        description: "",
        category: "",
        image_url: "",
        available: true,
    };
    const [editing, setEditing] = useState(null); // ถ้า null = สร้างใหม่
    const [form, setForm] = useState(empty);
    const [open, setOpen] = useState(false);

    // โหลดรายการ
    async function load() {
        try {
            setLoading(true);
            const rows = await fetchProducts();
            setList(rows);
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "โหลดรายการสินค้าไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { load(); }, []);

    // ค้นหาในหน้าเว็บ
    const filtered = useMemo(() => {
        const kw = q.trim().toLowerCase();
        if (!kw) return list;
        return list.filter(
            (p) =>
                p.name.toLowerCase().includes(kw) ||
                p.id.toLowerCase().includes(kw) ||
                (p.category || "").toLowerCase().includes(kw)
        );
    }, [list, q]);

    function openCreate() {
        setEditing(null);
        setForm({ ...empty, id: genProductId() });
        setOpen(true);
    }

    function openEdit(p) {
        setEditing(p.id);
        setForm({ ...p });
        setOpen(true);
    }

    // ✅ เหลือ handleSave อันเดียว (แบบ clean payload)
    async function handleSave(e) {
        e.preventDefault();

        const clean = {
            id: (form.id || "").trim(),
            name: (form.name || "").trim(),
            price: Number(form.price || 0),
            description: (form.description || "").trim(),
            category: (form.category || "").trim(),
            image_url: (form.image_url || "").trim(),
            available: !!form.available,
        };

        if (!clean.name) return alert("กรุณากรอกชื่อสินค้า");
        if (!clean.id || !/^S\d{2,3}$/i.test(clean.id)) return alert("กรุณาตรวจสอบรหัสสินค้า (เช่น S01, S12)");
        if (!(clean.price > 0)) return alert("ราคา ต้องมากกว่า 0");
        if (!clean.category) clean.category = "อื่นๆ";

        try {
            if (editing) {
                await updateProduct(editing, clean);
            } else {
                await createProduct(clean);
            }
            setOpen(false);
            await load();
        } catch (e) {
            console.error(e);
            const msg =
                e?.response?.data?.message ||
                e?.message ||
                "บันทึกสินค้าไม่สำเร็จ";
            const issues = e?.response?.data?.issues;
            if (issues && Array.isArray(issues)) {
                alert(
                    msg +
                    "\n\nรายละเอียด:\n" +
                    issues.map((it) => `- ${it.path?.join(".") || ""} : ${it.message}`).join("\n")
                );
            } else {
                alert(msg);
            }
        }
    }

    async function handleDelete(p) {
        if (!confirm(`ลบสินค้า "${p.name}" ?`)) return;
        try {
            await deleteProduct(p.id);
            await load();
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ลบสินค้าไม่สำเร็จ");
        }
    }

    async function uploadImage(file) {
        const fd = new FormData();
        fd.append("file", file);
        const r = await api.post("/uploads/image", fd, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return r.data?.url; // คืน URL ที่ backend ส่งมา
    }

    return (
        <div className="">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xl font-semibold">จัดการสินค้า</div>
                <div className="flex gap-2">
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="ค้นหาชื่อ/รหัส/หมวดหมู่…"
                        className="h-10 w-64 rounded-full border px-4"
                    />
                    <button
                        onClick={openCreate}
                        className="rounded-full bg-red-600 text-white px-4 h-10 hover:bg-red-700"
                    >
                        + เพิ่มสินค้า
                    </button>
                </div>
            </div>

            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">รหัส</th>
                            <th className="px-4 py-3 text-left">สินค้า</th>
                            <th className="px-4 py-3 text-left">หมวดหมู่</th>
                            <th className="px-4 py-3 text-right">ราคา</th>
                            <th className="px-4 py-3 text-center">พร้อมขาย</th>
                            <th className="px-4 py-3 text-right">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                                    กำลังโหลด…
                                </td>
                            </tr>
                        ) : filtered.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                                    ไม่มีข้อมูล
                                </td>
                            </tr>
                        ) : (
                            filtered.map((p) => (
                                <tr key={p.id} className="border-t">
                                    <td className="px-4 py-3">{p.id}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <img
                                                src={toImageUrl(p.image_url) || "https://placehold.co/64x48?text=No+Img"}
                                                alt=""
                                                className="h-12 w-16 rounded object-cover border"
                                            />
                                            <div>
                                                <div className="font-medium">{p.name}</div>
                                                <div className="text-xs text-gray-500 line-clamp-1">
                                                    {p.description || "-"}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">{p.category || "-"}</td>
                                    <td className="px-4 py-3 text-right">
                                        ฿ {Number(p.price).toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <span
                                            className={
                                                "inline-flex items-center rounded-full px-2 py-0.5 text-xs " +
                                                (p.available
                                                    ? "bg-green-100 text-green-700"
                                                    : "bg-gray-100 text-gray-600")
                                            }
                                        >
                                            {p.available ? "พร้อมขาย" : "งดขาย"}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => openEdit(p)}
                                                className="rounded-full border px-3 h-8 hover:bg-gray-50"
                                            >
                                                แก้ไข
                                            </button>
                                            <button
                                                onClick={() => handleDelete(p)}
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

            {/* Modal ฟอร์มสินค้า */}
            <Dialog open={open} onClose={() => setOpen(false)} title={editing ? "แก้ไขสินค้า" : "เพิ่มสินค้า"}>
                <form className="space-y-4" onSubmit={handleSave}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">รหัสสินค้า</label>
                            <input
                                value={form.id}
                                onChange={(e) => setForm({ ...form, id: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น S01"
                                disabled={!!editing}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm mb-1">ชื่อสินค้า</label>
                            <input
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น ส้มตำไทย"
                                required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">ราคา (บาท)</label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={form.price}
                                onChange={(e) => setForm({ ...form, price: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">หมวดหมู่</label>
                            <input
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น ส้มตำ / เครื่องดื่ม / ชุดเมนู"
                            />
                        </div>
                        <label className="flex items-center gap-2 text-sm md:justify-end">
                            <input
                                type="checkbox"
                                checked={form.available}
                                onChange={(e) => setForm({ ...form, available: e.target.checked })}
                            />
                            พร้อมขาย
                        </label>
                    </div>

                    <div>
                        <label className="block text-sm mb-1">รายละเอียด</label>
                        <textarea
                            value={form.description}
                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                            className="w-full rounded-lg border px-3 py-2 min-h-[80px]"
                            placeholder="อธิบายเมนูสั้น ๆ"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm mb-1">รูปภาพสินค้า</label>
                            <div className="space-y-2">
                                <input
                                    type="file"
                                    accept="image/*"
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
                                    className="block w-full text-sm"
                                />
                                <div className="text-xs text-gray-500">หรือ ใส่ลิงก์รูปภาพ (URL)</div>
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
                                src={toImageUrl(form.image_url) || "https://placehold.co/120x80?text=Preview"}
                                alt=""
                                className="h-20 w-32 rounded object-cover border"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setOpen(false)} className="rounded-full border px-4 h-10 hover:bg-gray-50">
                            ยกเลิก
                        </button>
                        <button type="submit" className="rounded-full bg-red-600 text-white px-4 h-10 hover:bg-red-700">
                            บันทึก
                        </button>
                    </div>
                </form>
            </Dialog>
        </div>
    );
}
