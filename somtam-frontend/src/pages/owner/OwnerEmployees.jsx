// src/pages/owner/OwnerEmployees.jsx
import { useEffect, useMemo, useState } from "react";
import {
    listEmployees,
    createEmployee,
    updateEmployee,
    deleteEmployee,
} from "../../services/employees";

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

export default function OwnerEmployees() {
    const [rows, setRows] = useState([]);
    const [q, setQ] = useState("");
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");

    // ฟอร์ม: ใช้คีย์ employee_* ให้ตรง backend/services
    const empty = {
        employee_id: "",
        employee_name: "",
        employee_tel: "",
        employee_email: "",
        employee_password: "", // เพิ่มเท่านั้น แก้ไขปล่อยว่างได้
        hire_date: "",
        image_url: "",
        employee_role: "STAFF",
    };
    const [form, setForm] = useState(empty);
    const [editingId, setEditingId] = useState(null);
    const [open, setOpen] = useState(false);

    async function load() {
        try {
            setLoading(true);
            setErr("");
            const data = await listEmployees();
            setRows(data);
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || "โหลดข้อมูลพนักงานไม่สำเร็จ");
            setRows([]);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => {
        const kw = q.trim().toLowerCase();
        if (!kw) return rows;
        return rows.filter(r =>
            (r.employee_id || "").toLowerCase().includes(kw) ||
            (r.employee_name || "").toLowerCase().includes(kw) ||
            (r.employee_email || "").toLowerCase().includes(kw)
        );
    }, [rows, q]);

    function openCreate() {
        setEditingId(null);
        setForm({ ...empty });
        setOpen(true);
    }

    function openEdit(row) {
        setEditingId(row.employee_id);
        setForm({
            employee_id: row.employee_id || "",
            employee_name: row.employee_name || "",
            employee_email: row.employee_email || "",
            employee_tel: row.employee_tel || "",
            employee_role: row.employee_role || "STAFF",
            hire_date: row.hire_date ? String(row.hire_date).slice(0, 10) : "",
            image_url: row.image_url || "",
            employee_password: "", // เว้นว่าง ถ้าไม่เปลี่ยนไม่ต้องส่ง
        });
        setOpen(true);
    }

    async function handleSave(e) {
        e.preventDefault();

        if (!form.employee_id.trim() && !editingId) {
            return alert("กรอกรหัสพนักงาน");
        }
        if (!form.employee_name.trim()) {
            return alert("กรอกชื่อพนักงาน");
        }

        try {
            if (editingId) {
                await updateEmployee(editingId, form);
            } else {
                await createEmployee(form);
            }
            setOpen(false);
            await load();
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "บันทึกไม่สำเร็จ");
        }
    }

    async function handleDelete(row) {
        if (!confirm(`ลบพนักงาน ${row.employee_name || row.employee_id}?`)) return;
        try {
            await deleteEmployee(row.employee_id);
            await load();
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ลบไม่สำเร็จ");
        }
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-semibold">พนักงาน</h1>
                <button onClick={openCreate} className="rounded-full bg-red-600 text-white px-4 h-10 hover:bg-red-700">
                    + เพิ่มพนักงาน
                </button>
            </div>

            <div className="mb-3">
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="ค้นหา รหัส/ชื่อ/อีเมล…"
                    className="h-10 w-full sm:w-72 rounded-full border px-4"
                />
            </div>

            {err && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{err}</div>}

            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">รหัส</th>
                            <th className="px-4 py-3 text-left">ชื่อ</th>
                            <th className="px-4 py-3 text-left">อีเมล</th>
                            <th className="px-4 py-3 text-left">โทร</th>
                            <th className="px-4 py-3 text-left">ตำแหน่ง</th>
                            <th className="px-4 py-3 text-left">เริ่มงาน</th>
                            <th className="px-4 py-3 text-right">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">กำลังโหลด…</td></tr>
                        ) : filtered.length === 0 ? (
                            <tr><td colSpan={7} className="px-4 py-6 text-center text-gray-500">ไม่มีข้อมูล</td></tr>
                        ) : filtered.map(emp => (
                            <tr key={emp.employee_id} className="border-t">
                                <td className="px-4 py-3">{emp.employee_id}</td>
                                <td className="px-4 py-3">{emp.employee_name}</td>
                                <td className="px-4 py-3">{emp.employee_email}</td>
                                <td className="px-4 py-3">{emp.employee_tel}</td>
                                <td className="px-4 py-3">{emp.employee_role}</td>
                                <td className="px-4 py-3">{emp.hire_date ? String(emp.hire_date).slice(0, 10) : "-"}</td>
                                <td className="px-4 py-3 text-right">
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => openEdit(emp)} className="rounded-full border px-3 h-8 hover:bg-gray-50">แก้ไข</button>
                                        <button onClick={() => handleDelete(emp)} className="rounded-full bg-red-600 text-white px-3 h-8 hover:bg-red-700">ลบ</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Dialog open={open} onClose={() => setOpen(false)} title={editingId ? "แก้ไขพนักงาน" : "เพิ่มพนักงาน"}>
                <form onSubmit={handleSave} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">รหัสพนักงาน</label>
                            <input
                                value={form.employee_id}
                                onChange={e => setForm({ ...form, employee_id: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder="เช่น Emp01"
                                disabled={!!editingId}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm mb-1">ชื่อพนักงาน</label>
                            <input
                                value={form.employee_name}
                                onChange={e => setForm({ ...form, employee_name: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">โทร</label>
                            <input
                                value={form.employee_tel}
                                onChange={e => setForm({ ...form, employee_tel: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">อีเมล</label>
                            <input
                                value={form.employee_email}
                                onChange={e => setForm({ ...form, employee_email: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">วันที่เริ่มงาน</label>
                            <input
                                type="date"
                                value={form.hire_date}
                                onChange={e => setForm({ ...form, hire_date: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm mb-1">รูปภาพ (URL)</label>
                            <input
                                value={form.image_url}
                                onChange={e => setForm({ ...form, image_url: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">บทบาท</label>
                            <select
                                value={form.employee_role}
                                onChange={e => setForm({ ...form, employee_role: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                            >
                                <option value="STAFF">STAFF</option>
                                <option value="OWNER">OWNER</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm mb-1">รหัสผ่าน {editingId ? "(เว้นว่างถ้าไม่เปลี่ยน)" : ""}</label>
                            <input
                                type="password"
                                value={form.employee_password}
                                onChange={e => setForm({ ...form, employee_password: e.target.value })}
                                className="w-full rounded-lg border px-3 h-10"
                                placeholder={editingId ? "ปล่อยว่างหากไม่เปลี่ยน" : ""}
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
