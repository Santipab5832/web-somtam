// src/pages/Reserve.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../lib/api";

const SLOTS = ["09:00-11:00", "11:00-13:00", "13:00-15:00", "15:00-17:00", "17:00-19:00", "19:00-21:00"];

function todayISO() {
    const d = new Date(); const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDaysISO(iso, days) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() + days);
    const pad = (n) => String(n).padStart(2, "0");
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}
function isWithin3Days(dateStr) {
    const base = new Date(); base.setHours(0, 0, 0, 0);
    const target = new Date(dateStr); target.setHours(0, 0, 0, 0);
    const diff = (target - base) / (24 * 60 * 60 * 1000);
    return diff >= 0 && diff <= 3;
}

// นับเวลาที่เหลือจนถึง reconfirm_end เป็น H:MM:SS หรือ M:SS
function fmtTimeLeft(endTs) {
    const end = new Date(endTs).getTime();
    const now = Date.now();
    let ms = Math.max(0, end - now);
    const h = Math.floor(ms / 3600000); ms -= h * 3600000;
    const m = Math.floor(ms / 60000); ms -= m * 60000;
    const s = Math.floor(ms / 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export default function Reserve() {
    const [date, setDate] = useState(todayISO());
    const maxDate = useMemo(() => addDaysISO(todayISO(), 3), []);
    const [slot, setSlot] = useState(SLOTS[0]);
    const [tables, setTables] = useState([]);
    const [selected, setSelected] = useState(null);
    const [slipFile, setSlipFile] = useState(null);
    const [slipUrl, setSlipUrl] = useState("");
    const [mine, setMine] = useState([]);
    const [loading, setLoading] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    // tick เพื่ออัปเดต countdown เฉพาะตอนมี RECONFIRM
    const [nowTick, setNowTick] = useState(Date.now());
    useEffect(() => {
        const hasReconfirm = mine.some((r) => r.derived_status === "RECONFIRM_REQUIRED");
        if (!hasReconfirm) return;
        const t = setInterval(() => setNowTick(Date.now()), 1000);
        return () => clearInterval(t);
    }, [mine]);

    // availability
    useEffect(() => {
        (async () => {
            if (!isWithin3Days(date)) { setTables([]); return; }
            const { data } = await api.get("/reservations/availability", { params: { date, slot } });
            setTables(data);
        })().catch(console.error);
    }, [date, slot, reloadKey]);

    // my reservations
    useEffect(() => {
        (async () => {
            try {
                const { data } = await api.get("/reservations/my");
                setMine(data);
            } catch {
                setMine([]); // 401 → ยังไม่ล็อกอิน
            }
        })();
    }, [reloadKey]);

    async function handleUpload(f) {
        setSlipFile(f);
        if (!f) { setSlipUrl(""); return; }
        const fd = new FormData(); fd.append("image", f); // field "image"
        const { data } = await api.post("/uploads/image", fd, { headers: { "Content-Type": "multipart/form-data" } });
        setSlipUrl(data?.url || data?.path || "");
    }

    async function handleCreate() {
        if (!selected) return alert("กรุณาเลือกโต๊ะ");
        if (!slipUrl) return alert("กรุณาอัปโหลดสลิป 200 บาท");

        setLoading(true);
        try {
            await api.post("/reservations", {
                table_id: selected.table_id,
                date, slot_label: slot,
                reservation_slip: slipUrl
            });
            alert("จองสำเร็จ! โปรดรอพนักงานตรวจสลิป");
            setSelected(null); setSlipFile(null); setSlipUrl("");
            setReloadKey((k) => k + 1);
        } catch (err) {
            alert(err?.response?.data?.message || "จองไม่สำเร็จ");
        } finally { setLoading(false); }
    }

    async function handleReconfirm(id) {
        try {
            await api.patch(`/reservations/${id}/confirm`);
            alert("ยืนยันเรียบร้อย รอติดต่อกลับ");
            setReloadKey((k) => k + 1);
        } catch (err) {
            alert(err?.response?.data?.message || "ยืนยันไม่สำเร็จ");
        }
    }

    async function handleCancel(id) {
        if (!window.confirm("ยืนยันการยกเลิก? (ไม่คืนมัดจำ)")) return;
        try {
            await api.patch(`/reservations/${id}/cancel/my`, { reason: "Customer cancelled" });
            setReloadKey((k) => k + 1);
        } catch (err) {
            alert(err?.response?.data?.message || "ยกเลิกไม่สำเร็จ");
        }
    }

    return (
        <div className="max-w-6xl mx-auto p-4">
            <h1 className="text-2xl font-bold mb-4">จองโต๊ะ</h1>

            <div className="grid md:grid-cols-3 gap-4">
                {/* เลือกวัน/รอบ */}
                <div className="p-4 border rounded-xl">
                    <label className="block text-sm font-semibold mb-1">เลือกวัน</label>
                    <input
                        type="date"
                        className="border rounded px-3 py-2 w-full"
                        value={date}
                        min={todayISO()}
                        max={maxDate}
                        onChange={(e) => setDate(e.target.value)}
                    />
                    {!isWithin3Days(date) && (
                        <p className="text-red-500 text-sm mt-1">เลือกได้ไม่เกิน 3 วัน</p>
                    )}

                    <div className="mt-3">
                        <label className="block text-sm font-semibold mb-1">เลือกรอบ</label>
                        {SLOTS.map((s) => (
                            <label key={s} className="block">
                                <input type="radio" name="slot" checked={slot === s} onChange={() => setSlot(s)} />{" "}
                                {s.replace("-", " - ")}
                            </label>
                        ))}
                    </div>
                </div>

                {/* รายการโต๊ะ */}
                <div className="p-4 border rounded-xl md:col-span-2">
                    <div className="flex justify-between items-center mb-3">
                        <div className="font-semibold">สถานะโต๊ะ</div>
                        <button className="text-sm underline" onClick={() => setReloadKey((k) => k + 1)}>รีเฟรช</button>
                    </div>

                    {!isWithin3Days(date) ? (
                        <div className="text-gray-500">กรุณาเลือกวันที่อยู่ในช่วงกำหนด</div>
                    ) : (
                        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                            {tables.map((t) => {
                                const selectable = t.status === "free";
                                const picked = selected?.table_id === t.table_id;
                                return (
                                    <div
                                        key={t.table_id}
                                        className={`p-3 border rounded-xl cursor-pointer ${picked ? "ring-2 ring-green-500" : ""} ${selectable ? "hover:bg-green-50" : "opacity-60 cursor-not-allowed"
                                            }`}
                                        onClick={() => selectable && setSelected(t)}
                                    >
                                        <div className="flex justify-between">
                                            <div className="font-semibold">โต๊ะ {t.table_id}</div>
                                            <span
                                                className={`text-xs px-2 py-1 rounded-full ${t.status === "free"
                                                        ? "bg-green-100 text-green-700"
                                                        : t.status === "pending"
                                                            ? "bg-yellow-100 text-yellow-700"
                                                            : "bg-gray-200 text-gray-600"
                                                    }`}
                                            >
                                                {t.status === "free" ? "ว่าง" : t.status === "pending" ? "รอตรวจ" : "จองแล้ว"}
                                            </span>
                                        </div>
                                        <div className="text-sm text-gray-600">รองรับ {t.capacity} คน</div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* สลิป + ปุ่มจอง */}
                    <div className="mt-4 p-3 border rounded-xl">
                        <div className="font-semibold mb-1">ค่ามัดจำ 200 บาท (แนบสลิป)</div>
                        <input type="file" accept="image/*" onChange={(e) => handleUpload(e.target.files?.[0] || null)} />
                        {slipUrl && <div className="text-green-700 text-sm mt-1">อัปโหลดแล้ว ✓</div>}
                        <button
                            disabled={!selected || !slipUrl || loading}
                            onClick={handleCreate}
                            className={`mt-3 px-4 py-2 rounded text-white ${!selected || !slipUrl || loading ? "bg-gray-400" : "bg-green-600 hover:bg-green-700"
                                }`}
                        >
                            {loading ? "กำลังจอง..." : "จอง"}
                        </button>
                    </div>
                </div>
            </div>

            {/* การจองของฉัน */}
            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">การจองของฉัน</h2>
                {mine.length === 0 ? (
                    <div className="text-gray-500">ยังไม่มีรายการจอง</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full border rounded-xl">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="px-3 py-2 text-left">รหัส</th>
                                    <th className="px-3 py-2 text-left">วันที่</th>
                                    <th className="px-3 py-2 text-left">เวลา</th>
                                    <th className="px-3 py-2 text-left">โต๊ะ</th>
                                    <th className="px-3 py-2 text-left">สถานะ</th>
                                    <th className="px-3 py-2 text-right">จัดการ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {mine.map((r) => {
                                    const dateISO = r.start_time?.slice(0, 10);

                                    const rawStatus = r.Reservation_status || r.reservation_status; // รองรับทั้งชื่อคอลัมน์
                                    const derived = r.derived_status || rawStatus;

                                    const isDone = !!r.final_confirmed_at || derived === "DONE";
                                    const isCancelled = rawStatus === "X" || derived === "CANCELLED";

                                    // ยกเลิกได้เฉพาะก่อนวันจอง และยังไม่ DONE/CANCELLED
                                    const canCancel =
                                        dateISO > todayISO() && !isDone && !isCancelled;

                                    const canReconfirm = derived === "RECONFIRM_REQUIRED";

                                    return (
                                        <tr key={r.reservation_id} className="border-t">
                                            <td className="px-3 py-2">#{r.reservation_id}</td>
                                            <td className="px-3 py-2">{dateISO}</td>
                                            <td className="px-3 py-2">{r.slot_label?.replace("-", " - ")}</td>
                                            <td className="px-3 py-2">{r.table_id}</td>
                                            <td className="px-3 py-2">{derived}</td>
                                            <td className="px-3 py-2 text-right">
                                                {canReconfirm && (
                                                    <div className="inline-flex items-center gap-2">
                                                        <button
                                                            className="px-3 py-1 bg-green-600 text-white rounded"
                                                            onClick={() => handleReconfirm(r.reservation_id)}
                                                        >
                                                            ยืนยัน
                                                        </button>
                                                        {r.reconfirm_end && (
                                                            <span className="text-xs text-orange-700 bg-orange-100 px-2 py-1 rounded">
                                                                เหลือเวลา {fmtTimeLeft(r.reconfirm_end)}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                {canCancel && (
                                                    <button
                                                        className="ml-2 px-3 py-1 bg-red-600 text-white rounded"
                                                        onClick={() => handleCancel(r.reservation_id)}
                                                    >
                                                        ยกเลิก
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
