// src/pages/staff/SalesToday.jsx
import { useEffect, useMemo, useState } from "react";
import { getDailySales } from "../../services/reports";
import { staffListOrders } from "../../services/orders";

function todayStr() {
    const d = new Date();
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
}
function fmtDateThai(d = new Date()) {
    const opt = { year: "numeric", month: "long", day: "numeric" };
    return new Date(d).toLocaleDateString("th-TH", opt);
}
function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}
function readRole() {
    const r1 = (localStorage.getItem("somtam_role") || "").toUpperCase();
    let r2 = "";
    try {
        r2 = (
            JSON.parse(localStorage.getItem("auth") || "null")?.user?.role || ""
        ).toUpperCase();
    } catch { }
    const role = r1 || r2 || "";
    return role === "EMPLOYEE" ? "STAFF" : role;
}

export default function SalesToday() {
    const role = readRole();
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const [summary, setSummary] = useState({
        payments_count: 0,
        gross_amount: 0,
        total_discount: 0,
        net_amount: 0,
    });
    const [items, setItems] = useState([]); // รายการขายแบบย่อ (fallback จะสร้างให้)

    const reportDate = todayStr();

    async function load() {
        try {
            setErr("");
            setLoading(true);

            // 1) พยายามใช้ /reports/daily ก่อน
            try {
                const data = await getDailySales(reportDate);

                // รองรับหลายรูปแบบ response
                const sum =
                    data?.summary ||
                    data?.data?.summary ||
                    data || {
                        payments_count: 0,
                        gross_amount: 0,
                        total_discount: 0,
                        net_amount: 0,
                    };

                setSummary({
                    payments_count:
                        Number(sum.payments_count ?? sum.count ?? 0) || 0,
                    gross_amount:
                        Number(sum.gross_amount ?? sum.gross ?? sum.total ?? 0) || 0,
                    total_discount:
                        Number(sum.total_discount ?? sum.discount ?? 0) || 0,
                    net_amount:
                        Number(
                            sum.net_amount ??
                            (sum.gross_amount ?? 0) - (sum.total_discount ?? 0)
                        ) || 0,
                });

                // ถ้า BE ส่งรายการมาด้วยก็ใช้เลย ไม่งั้นปล่อยว่าง (ไม่จำเป็นต้องมี)
                const arr =
                    data?.items ||
                    data?.orders ||
                    data?.lines ||
                    [];
                if (Array.isArray(arr)) setItems(arr);
                return; // จบด้วยรายงานสำเร็จ
            } catch (e) {
                // ไป fallback ต่อด้านล่าง
            }

            // 2) Fallback: ดึงออเดอร์ Paid ทั้งหมดแล้วคัดเฉพาะของวันนี้
            const list = await staffListOrders({ status: "Paid" });
            const onlyToday = (Array.isArray(list) ? list : []).filter((o) => {
                const ts = String(o.order_date || "").slice(0, 10);
                return ts === reportDate;
            });

            const gross = onlyToday.reduce(
                (s, o) => s + Number(o.total_price || 0),
                0
            );
            // ฝั่ง fallback ไม่รู้ discount ต่อบิล → ถือว่า 0
            setSummary({
                payments_count: onlyToday.length,
                gross_amount: gross,
                total_discount: 0,
                net_amount: gross,
            });

            // แปลงเป็นรายการย่อไว้แสดงตาราง
            setItems(
                onlyToday.map((o) => ({
                    order_id: o.order_id,
                    order_date: o.order_date,
                    order_type: o.order_type,
                    order_status: o.order_status,
                    total_price: o.total_price,
                }))
            );
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e.message || "โหลดรายงานไม่สำเร็จ");
            setSummary({
                payments_count: 0,
                gross_amount: 0,
                total_discount: 0,
                net_amount: 0,
            });
            setItems([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!["STAFF", "OWNER"].includes(role)) {
            setErr("หน้านี้สำหรับพนักงาน/เจ้าของเท่านั้น");
            setItems([]);
            return;
        }
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [role]);

    const cards = useMemo(
        () => [
            { label: "จำนวนบิล", value: summary.payments_count },
            { label: "ยอดรวม (ก่อนส่วนลด)", value: `฿ ${Baht(summary.gross_amount)}` },
            { label: "ส่วนลดรวม", value: `฿ ${Baht(summary.total_discount)}` },
            { label: "ยอดสุทธิ", value: `฿ ${Baht(summary.net_amount)}` },
        ],
        [summary]
    );

    return (
        <div className="p-4 max-w-6xl mx-auto">
            <h1 className="text-2xl font-semibold mb-1">ประวัติการขายวันนี้</h1>
            <div className="text-gray-600 mb-4">วันที่: {fmtDateThai(reportDate)}</div>

            {err && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {err}
                </div>
            )}

            {/* การ์ดสรุป */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                {cards.map((c, i) => (
                    <div key={i} className="rounded-2xl border bg-white p-4">
                        <div className="text-sm text-gray-500">{c.label}</div>
                        <div className="text-xl font-semibold mt-1">{c.value}</div>
                    </div>
                ))}
            </div>

            {/* ตารางรายการ (ย่อ) */}
            <div className="rounded-2xl border overflow-x-auto bg-white">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">เลขที่</th>
                            <th className="px-4 py-3 text-left">เวลา</th>
                            <th className="px-4 py-3 text-left">ประเภท</th>
                            <th className="px-4 py-3 text-left">สถานะ</th>
                            <th className="px-4 py-3 text-right">ยอดสุทธิ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                                    กำลังโหลด…
                                </td>
                            </tr>
                        ) : items.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                                    วันนี้ยังไม่มีรายการขาย
                                </td>
                            </tr>
                        ) : (
                            items.map((o) => (
                                <tr key={o.order_id} className="border-t">
                                    <td className="px-4 py-3">#{o.order_id}</td>
                                    <td className="px-4 py-3">
                                        {String(o.order_date || "").replace("T", " ").slice(11, 19)}
                                    </td>
                                    <td className="px-4 py-3">{String(o.order_type || "").toUpperCase()}</td>
                                    <td className="px-4 py-3">{o.order_status || "Paid"}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(o.total_price)}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* ไม่มีปุ่มพิมพ์/Export ใด ๆ — View-only ตามสcope */}
        </div>
    );
}
