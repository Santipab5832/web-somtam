import { useEffect, useMemo, useState } from "react";
import {
    fetchPromotions,
    createPromotion,
    updatePromotion,
    deletePromotion,
} from "../../services/promotions";

function Dialog({ open, onClose, title, children }) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/40" onClick={onClose} />
            <div className="absolute inset-x-0 top-10 mx-auto w-[95%] max-w-3xl rounded-2xl bg-white shadow-xl">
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

export default function OwnerPromotions() {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [q, setQ] = useState("");
    const [errorMsg, setErrorMsg] = useState("");

    const empty = {
        id: "",
        name: "",
        description: "",
        type: "DISPLAY",
        discount_percent: 0,
        discount_amount: 0,
        min_amount: "",
        combo_items: "",
        combo_price: "",
        start_date: "",
        end_date: "",
        is_active: true,
    };
    const [form, setForm] = useState(empty);
    const [editing, setEditing] = useState(null);
    const [open, setOpen] = useState(false);

    async function load() {
        try {
            setLoading(true);
            setErrorMsg("");
            const list = await fetchPromotions();
            setRows(list);
        } catch (e) {
            console.error(e);
            setRows([]);
            setErrorMsg(e?.response?.data?.message || "โหลดโปรโมชั่นไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => {
        const kw = q.trim().toLowerCase();
        if (!kw) return rows;
        return rows.filter(r =>
            (r.name || "").toLowerCase().includes(kw) ||
            (r.id || "").toLowerCase().includes(kw) ||
            (r.type || "").toLowerCase().includes(kw)
        );
    }, [rows, q]);

    function openCreate() {
        setEditing(null);
        setForm({ ...empty });
        setOpen(true);
    }

    function openEdit(p) {
        setEditing(p.id);
        setForm({
            id: p.id,
            name: p.name,
            description: p.description || "",
            type: p.type || "DISPLAY",
            discount_percent: p.discount_percent || 0,
            discount_amount: p.discount_amount || 0,
            min_amount: p.min_amount ?? "",
            combo_items: Array.isArray(p.combo_items) ? p.combo_items.join(",") : (p.combo_items || ""),
            combo_price: p.combo_price ?? "",
            start_date: p.start_date || "",
            end_date: p.end_date || "",
            is_active: !!p.is_active,
        });
        setOpen(true);
    }

    async function handleSave(e) {
        e.preventDefault();
        if (!form.name.trim()) return alert("กรุณากรอกชื่อโปรโมชั่น");
        if (!form.id.trim()) return alert("กรุณากรอกรหัสโปรโมชั่น (เช่น Pro01)");

        if (form.type === "PERCENT" && Number(form.discount_percent) <= 0) {
            return alert("ส่วนลด (%) ต้องมากกว่า 0");
        }
        if (form.type === "FIXED" && Number(form.discount_amount) <= 0) {
            return alert("ส่วนลด (บาท) ต้องมากกว่า 0");
        }
        if (form.type === "COMBO") {
            if (!form.combo_items.trim()) return alert("คอมโบต้องระบุรายการสินค้า (เช่น S01,D01)");
            if (!form.combo_price || Number(form.combo_price) <= 0) return alert("ราคาคอมโบต้องมากกว่า 0");
        }

        try {
            if (editing) await updatePromotion(editing, form);
            else await createPromotion(form);
            setOpen(false);
            await load();
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "บันทึกโปรโมชั่นไม่สำเร็จ");
        }
    }

    async function handleDelete(p) {
        if (!confirm(`ลบโปรโมชั่น "${p.name}" ?`)) return;
        try {
            await deletePromotion(p.id);
            await load();
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ลบโปรโมชั่นไม่สำเร็จ");
        }
    }

    return (
        <div>
            <h1 className="text-2xl font-semibold mb-4">โปรโมชั่น</h1>

            {errorMsg && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {errorMsg}
                </div>
            )}

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="ค้นหา ชื่อ/รหัส/ประเภท…"
                    className="h-10 w-full sm:w-64 rounded-full border px-4"
                />
                <button
                    onClick={openCreate}
                    className="rounded-full bg-red-600 text-white px-4 h-10 hover:bg-red-700"
                >
                    + เพิ่มโปรโมชั่น
                </button>
            </div>

            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">รหัส</th>
                            <th className="px-4 py-3 text-left">ชื่อ</th>
                            <th className="px-4 py-3 text-left">ประเภท</th>
                            <th className="px-4 py-3 text-left">ช่วงเวลา</th>
                            <th className="px-4 py-3 text-center">สถานะ</th>
                            <th className="px-4 py-3 text-right">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">กำลังโหลด…</td></tr>
                        ) : filtered.length === 0 ? (
                            <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">ไม่มีข้อมูล</td></tr>
                        ) : filtered.map(p => (
                            <tr key={p.id} className="border-t">
                                <td className="px-4 py-3">{p.id}</td>
                                <td className="px-4 py-3">
                                    <div className="font-medium">{p.name}</div>
                                    <div className="text-xs text-gray-500 line-clamp-1">{p.description || "-"}</div>
                                </td>
                                <td className="px-4 py-3">{p.type}</td>
                                <td className="px-4 py-3">
                                    {p.start_date || "-"} → {p.end_date || "-"}
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <span className={
                                        "inline-flex items-center rounded-full px-2 py-0.5 text-xs " +
                                        (p.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600")
                                    }>
                                        {p.is_active ? "เปิดใช้" : "ปิด"}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-right">
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => openEdit(p)} className="rounded-full border px-3 h-8 hover:bg-gray-50">แก้ไข</button>
                                        <button onClick={() => handleDelete(p)} className="rounded-full bg-red-600 text-white px-3 h-8 hover:bg-red-700">ลบ</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Dialog open={open} onClose={() => setOpen(false)} title={editing ? "แก้ไขโปรโมชั่น" : "เพิ่มโปรโมชั่น"}>
                <form className="space-y-4" onSubmit={handleSave}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">รหัสโปรโมชั่น</label>
                            <input
                                value={form.id}
                                onChange={(e) => setForm({ ...form, id: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น Pro01"
                                disabled={!!editing}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm mb-1">ชื่อโปรโมชั่น</label>
                            <input
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น ซื้อครบ 500 ลด 10%"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm mb-1">รายละเอียด</label>
                        <textarea
                            value={form.description}
                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                            className="w-full rounded-lg border px-3 py-2 min-h-[80px]"
                            placeholder="อธิบายเงื่อนไขเพิ่มเติม"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-sm mb-1">ประเภท</label>
                            <select
                                value={form.type}
                                onChange={(e) => setForm({ ...form, type: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            >
                                <option value="DISPLAY">DISPLAY (แสดงข่าวสาร)</option>
                                <option value="PERCENT">PERCENT (% จากยอด)</option>
                                <option value="FIXED">FIXED (ลดเป็นจำนวนเงิน)</option>
                                <option value="COMBO">COMBO (ชุดสินค้าราคาพิเศษ)</option>
                            </select>
                        </div>

                        {(form.type === "PERCENT" || form.type === "FIXED") && (
                            <div>
                                <label className="block text-sm mb-1">ยอดขั้นต่ำ (บาท)</label>
                                <input
                                    type="number" step="0.01" min="0"
                                    value={form.min_amount}
                                    onChange={(e) => setForm({ ...form, min_amount: e.target.value })}
                                    className="w-full rounded-lg border px-3 h-10"
                                    placeholder="เช่น 500.00"
                                />
                            </div>
                        )}

                        {form.type === "PERCENT" && (
                            <div>
                                <label className="block text-sm mb-1">ส่วนลด (%)</label>
                                <input
                                    type="number" step="0.01" min="0"
                                    value={form.discount_percent}
                                    onChange={(e) => setForm({ ...form, discount_percent: e.target.value })}
                                    className="w-full rounded-lg border px-3 h-10"
                                    placeholder="เช่น 10"
                                />
                            </div>
                        )}

                        {form.type === "FIXED" && (
                            <div>
                                <label className="block text-sm mb-1">ส่วนลด (บาท)</label>
                                <input
                                    type="number" step="0.01" min="0"
                                    value={form.discount_amount}
                                    onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
                                    className="w-full rounded-lg border px-3 h-10"
                                    placeholder="เช่น 50"
                                />
                            </div>
                        )}

                        {form.type === "COMBO" && (
                            <>
                                <div>
                                    <label className="block text-sm mb-1">สินค้าในคอมโบ (คั่นด้วย , )</label>
                                    <input
                                        value={form.combo_items}
                                        onChange={(e) => setForm({ ...form, combo_items: e.target.value })}
                                        className="w-full rounded-lg border px-3 h-10"
                                        placeholder="เช่น S01,D01"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm mb-1">ราคาคอมโบ (บาท)</label>
                                    <input
                                        type="number" step="0.01" min="0"
                                        value={form.combo_price}
                                        onChange={(e) => setForm({ ...form, combo_price: e.target.value })}
                                        className="w-full rounded-lg border px-3 h-10"
                                        placeholder="เช่น 80.00"
                                    />
                                </div>
                            </>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-sm mb-1">เริ่ม</label>
                            <input
                                type="date"
                                value={form.start_date}
                                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">สิ้นสุด</label>
                            <input
                                type="date"
                                value={form.end_date}
                                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            />
                        </div>
                        <label className="flex items-center gap-2 text-sm md:col-span-2">
                            <input
                                type="checkbox"
                                checked={form.is_active}
                                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                            />
                            เปิดใช้งาน
                        </label>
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
