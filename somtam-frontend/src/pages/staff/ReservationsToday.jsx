// src/pages/staff/ReservationsToday.jsx
import { useEffect, useMemo, useState } from "react";
import {
    RESERVE_SLOTS,
    getReservationsToday,
    verifyReservation,
    finalConfirmReservation,
    staffCancelReservation,
} from "../../services/reservations";

function todayISO() {
    const d = new Date(); const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function ReservationsToday() {
    const [date, setDate] = useState(todayISO());
    const [slot, setSlot] = useState("");
    const [status, setStatus] = useState("");
    const [q, setQ] = useState("");
    const [qDebounced, setQDebounced] = useState("");
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [tick, setTick] = useState(Date.now());

    // debounce 300ms
    useEffect(() => {
        const t = setTimeout(() => setQDebounced(q), 300);
        return () => clearTimeout(t);
    }, [q]);

    // countdown tick
    useEffect(() => {
        const t = setInterval(() => setTick(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);

    async function load() {
        setLoading(true);
        try {
            const { items } = await getReservationsToday({
                date,
                slot: slot || undefined,
                status: status || undefined,
                q: qDebounced || undefined,
            });
            setItems(items || []);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => { load(); /* eslint-disable-next-line */ }, [date, slot, status, qDebounced]);

    const stats = useMemo(() => {
        const base = { P: 0, C: 0, X: 0 };
        const derived = {
            RECONFIRM_REQUIRED: 0,
            CONFIRMED_WAITING: 0,
            WAIT_CONTACT: 0,
            DONE: 0,
            CANCELLED: 0,
        };
        items.forEach(r => {
            base[r.Reservation_status] = (base[r.Reservation_status] || 0) + 1;
            derived[r.derived_status] = (derived[r.derived_status] || 0) + 1;
        });
        const total = items.length || 1;
        return { base, derived, total };
    }, [items, tick]);

    function fmt(dt) { return dt?.slice(11, 16) || ""; }
    function fmtCountdown(endTs) {
        if (!endTs) return "";
        const end = new Date(endTs).getTime();
        let ms = Math.max(0, end - Date.now());
        const h = Math.floor(ms / 3600000); ms -= h * 3600000;
        const m = Math.floor(ms / 60000); ms -= m * 60000;
        const s = Math.floor(ms / 1000);
        const pad = (n) => String(n).padStart(2, "0");
        return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
    }

    async function onVerify(id) {
        if (!window.confirm("ยืนยันสลิปการจองนี้?")) return;
        await verifyReservation(id);
        await load();
    }
    async function onFinalConfirm(id) {
        if (!window.confirm("ยืนยันรอบสุดท้ายให้ลูกค้ารายนี้?")) return;
        await finalConfirmReservation(id);
        await load();
    }
    async function onCancel(id) {
        const reason = window.prompt("เหตุผลการยกเลิก (แสดงในประวัติ):", "Invalid slip");
        if (reason === null) return;
        await staffCancelReservation(id, reason || undefined);
        await load();
    }

    // กราฟ: สร้างข้อมูล stacked bar (สัดส่วนแต่ละ derived)
    const graphSegments = useMemo(() => {
        const order = [
            ["RECONFIRM_REQUIRED", "bg-orange-400"],
            ["CONFIRMED_WAITING", "bg-indigo-400"],
            ["WAIT_CONTACT", "bg-purple-400"],
            ["DONE", "bg-green-500"],
            ["CANCELLED", "bg-gray-400"],
        ];
        return order.map(([key, color]) => ({
            key,
            color,
            count: stats.derived[key] || 0,
            pct: Math.round(((stats.derived[key] || 0) * 100) / stats.total),
        }));
    }, [stats]);

    return (
        <div className="max-w-7xl mx-auto p-4">
            <h1 className="text-2xl font-bold mb-3">การจองโต๊ะวันนี้ (พนักงาน)</h1>

            {/* ฟิลเตอร์ + ค้นหา */}
            <div className="flex flex-wrap gap-3 items-end mb-4">
                <div>
                    <label className="block text-sm font-semibold mb-1">วันที่</label>
                    <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border rounded px-3 py-2" />
                </div>
                <div>
                    <label className="block text-sm font-semibold mb-1">รอบ</label>
                    <select value={slot} onChange={(e) => setSlot(e.target.value)} className="border rounded px-3 py-2">
                        <option value="">ทั้งหมด</option>
                        {RESERVE_SLOTS.map((s) => (
                            <option key={s} value={s}>{s.replace("-", " - ")}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-semibold mb-1">สถานะ (ฐาน)</label>
                    <select value={status} onChange={(e) => setStatus(e.target.value)} className="border rounded px-3 py-2">
                        <option value="">ทั้งหมด</option>
                        <option value="P">P (รอตรวจสลิป)</option>
                        <option value="C">C (รับสลิปแล้ว)</option>
                        <option value="X">X (ยกเลิก)</option>
                    </select>
                </div>

                <div className="flex-1 min-w-[220px]">
                    <label className="block text-sm font-semibold mb-1">ค้นหา (รหัส/ชื่อลูกค้า/เบอร์/โต๊ะ/รอบ)</label>
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="เช่น TR012, Demo, 089..., T07, 09:00-11:00"
                        className="w-full border rounded px-3 py-2"
                    />
                </div>

                <button onClick={load} className="px-4 py-2 rounded bg-gray-800 text-white disabled:opacity-50" disabled={loading}>
                    {loading ? "กำลังโหลด..." : "รีเฟรช"}
                </button>
            </div>

            {/* แดชบอร์ดการ์ดรวม */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3 mb-4">
                <Badge label="ทั้งหมด" value={stats.total} />
                <Badge label="รอตรวจสลิป (P)" value={stats.base.P} tone="yellow" />
                <Badge label="ร้านรับแล้ว (C)" value={stats.base.C} tone="blue" />
                <Badge label="ยกเลิก (X)" value={stats.base.X} tone="gray" />
                <Badge label="ต้องยืนยันซ้ำ" value={stats.derived.RECONFIRM_REQUIRED} tone="orange" />
                <Badge label="รอช่วงยืนยัน" value={stats.derived.CONFIRMED_WAITING} tone="indigo" />
                <Badge label="รอติดต่อกลับ" value={stats.derived.WAIT_CONTACT} tone="purple" />
                <Badge label="ยืนยันแล้ว (DONE)" value={stats.derived.DONE} tone="green" />
                <Badge label="ยกเลิกแล้ว" value={stats.derived.CANCELLED} tone="gray" />
            </div>

            {/* กราฟสรุปวันนี้: Stacked Bar */}
            <div className="mb-6 p-4 border rounded-xl">
                <div className="flex items-center justify-between mb-3">
                    <div className="font-semibold">กราฟสรุปรายสถานะ (วันนี้)</div>
                    <div className="text-sm text-gray-500">ทั้งหมด {stats.total} รายการ</div>
                </div>

                <div className="w-full h-6 bg-gray-100 rounded overflow-hidden flex">
                    {graphSegments.map(seg => (
                        <div
                            key={seg.key}
                            title={`${seg.key}: ${seg.count} (${seg.pct}%)`}
                            className={`${seg.color}`}
                            style={{ width: `${seg.pct}%` }}
                        />
                    ))}
                </div>

                <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2">
                    {graphSegments.map(seg => (
                        <div key={seg.key} className="text-sm flex items-center gap-2">
                            <span className={`inline-block w-3 h-3 rounded ${seg.color}`} />
                            <span className="min-w-[130px]">{labelMap(seg.key)}</span>
                            <span className="text-gray-600">— {seg.count} ราย ({seg.pct}%)</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* ตาราง */}
            <div className="overflow-x-auto border rounded-xl">
                <table className="min-w-full">
                    <thead className="bg-gray-100">
                        <tr>
                            <Th>รหัส</Th>
                            <Th>ลูกค้า</Th>
                            <Th>รอบ</Th>
                            <Th>เวลา</Th>
                            <Th>โต๊ะ</Th>
                            <Th>สถานะ</Th>
                            <Th>ลูกค้ายืนยันซ้ำ</Th>
                            <Th right>จัดการ</Th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((r) => {
                            const canVerify = r.Reservation_status === "P";
                            const canFinalConfirm = r.derived_status === "WAIT_CONTACT";
                            const canCancel = r.Reservation_status !== "X" && !r.final_confirmed_at;

                            return (
                                <tr key={r.reservation_id} className="border-t">
                                    <Td>#{r.reservation_id}</Td>
                                    <Td>
                                        <div className="leading-tight">
                                            <div className="font-medium">{r.customer_name || "-"}</div>
                                            <div className="text-xs text-gray-600">{r.customer_phone || "-"}</div>
                                        </div>
                                    </Td>
                                    <Td>{r.slot_label?.replace("-", " - ")}</Td>
                                    <Td>{fmt(r.start_time)} - {fmt(r.end_time)}</Td>
                                    <Td>{r.table_id}</Td>
                                    <Td>
                                        <span className="text-sm">
                                            {r.Reservation_status} {r.derived_status ? `(${r.derived_status})` : ""}
                                            {r.derived_status === "RECONFIRM_REQUIRED" && r.reconfirm_end && (
                                                <span className="ml-2 text-xs text-orange-700 bg-orange-100 px-2 py-0.5 rounded">
                                                    เหลือ {fmtCountdown(r.reconfirm_end)}
                                                </span>
                                            )}
                                        </span>
                                    </Td>
                                    <Td>{r.Customer_confirmed_at ? "ยืนยันแล้ว" : "-"}</Td>
                                    <Td right>
                                        {canVerify && (
                                            <button className="px-3 py-1 rounded bg-blue-600 text-white mr-2" onClick={() => onVerify(r.reservation_id)}>
                                                ยืนยันสลิป
                                            </button>
                                        )}
                                        {canFinalConfirm && (
                                            <button className="px-3 py-1 rounded bg-green-600 text-white mr-2" onClick={() => onFinalConfirm(r.reservation_id)}>
                                                ยืนยันสุดท้าย
                                            </button>
                                        )}
                                        {canCancel && (
                                            <button className="px-3 py-1 rounded bg-red-600 text-white" onClick={() => onCancel(r.reservation_id)}>
                                                ยกเลิก
                                            </button>
                                        )}
                                    </Td>
                                </tr>
                            );
                        })}
                        {items.length === 0 && (
                            <tr>
                                <td colSpan={8} className="px-4 py-6 text-center text-gray-500">
                                    ไม่มีรายการ
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function labelMap(k) {
    return ({
        RECONFIRM_REQUIRED: "ต้องยืนยันซ้ำ (ลูกค้า)",
        CONFIRMED_WAITING: "รอช่วงยืนยัน",
        WAIT_CONTACT: "รอติดต่อกลับ",
        DONE: "ยืนยันแล้ว (DONE)",
        CANCELLED: "ยกเลิกแล้ว",
    }[k] || k);
}

function Badge({ label, value, tone = "gray" }) {
    const tones = {
        gray: "bg-gray-100 text-gray-800",
        yellow: "bg-yellow-100 text-yellow-800",
        blue: "bg-blue-100 text-blue-800",
        green: "bg-green-100 text-green-800",
        purple: "bg-purple-100 text-purple-800",
        orange: "bg-orange-100 text-orange-800",
        indigo: "bg-indigo-100 text-indigo-800",
    };
    return (
        <div className={`px-3 py-2 rounded-lg ${tones[tone]} flex items-center justify-between`}>
            <span className="text-sm">{label}</span>
            <span className="font-semibold">{value}</span>
        </div>
    );
}
function Th({ children, right }) {
    return <th className={`px-3 py-2 text-left ${right ? "text-right" : ""}`}>{children}</th>;
}
function Td({ children, right }) {
    return <td className={`px-3 py-2 align-top ${right ? "text-right" : ""}`}>{children}</td>;
}
