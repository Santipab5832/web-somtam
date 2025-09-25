// src/pages/owner/OwnerReports.jsx
import { useEffect, useMemo, useState } from "react";
import { getDailySales, getMonthlySales, getYearlySales } from "../../services/reports";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function todayYMD() {
    const d = new Date();
    return d.toISOString().slice(0, 10);
}
function thisYear() {
    return new Date().getFullYear();
}
function thisMonth() {
    return new Date().getMonth() + 1; // 1-12
}
function readRole() {
    const r1 = (localStorage.getItem("somtam_role") || "").toUpperCase();
    let r2 = "";
    try { r2 = (JSON.parse(localStorage.getItem("auth") || "null")?.user?.role || "").toUpperCase(); } catch { }
    return (r1 || r2 || "");
}

/** สร้าง CSV แล้วดาวน์โหลด */
function downloadCSV(filename, headers, rows) {
    const esc = (v) => {
        const s = String(v ?? "");
        if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
        return s;
    };
    const csv = [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export default function OwnerReports() {
    const role = readRole();
    const isOwner = role === "OWNER";

    const [tab, setTab] = useState("daily"); // 'daily' | 'monthly' | 'yearly'
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");

    // ฟิลเตอร์
    const [date, setDate] = useState(todayYMD()); // daily
    const [mYear, setMYear] = useState(thisYear()); // monthly
    const [mMonth, setMMonth] = useState(thisMonth());
    const [yYear, setYYear] = useState(thisYear());

    // ข้อมูล
    const [summary, setSummary] = useState({ payments_count: 0, gross_amount: 0, total_discount: 0, net_amount: 0 });
    const [items, setItems] = useState([]); // โครงสร้างต่างกันในแต่ละแท็บ

    async function load() {
        try {
            setErr(""); setLoading(true);
            if (tab === "daily") {
                const data = await getDailySales(date);
                setSummary({
                    payments_count: Number(data?.summary?.payments_count || 0),
                    gross_amount: Number(data?.summary?.gross_amount || 0),
                    total_discount: Number(data?.summary?.total_discount || 0),
                    net_amount: Number(data?.summary?.net_amount || 0),
                });
                setItems(Array.isArray(data?.items) ? data.items : []);
            } else if (tab === "monthly") {
                const data = await getMonthlySales(mYear, String(mMonth).padStart(2, "0"));
                setSummary({
                    payments_count: Number(data?.summary?.payments_count || 0),
                    gross_amount: Number(data?.summary?.gross_amount || 0),
                    total_discount: Number(data?.summary?.total_discount || 0),
                    net_amount: Number(data?.summary?.net_amount || 0),
                });
                setItems(Array.isArray(data?.items) ? data.items : []);
            } else {
                const data = await getYearlySales(yYear);
                setSummary({
                    payments_count: Number(data?.summary?.payments_count || 0),
                    gross_amount: Number(data?.summary?.gross_amount || 0),
                    total_discount: Number(data?.summary?.total_discount || 0),
                    net_amount: Number(data?.summary?.net_amount || 0),
                });
                setItems(Array.isArray(data?.items) ? data.items : []);
            }
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e.message || "โหลดรายงานไม่สำเร็จ");
            setSummary({ payments_count: 0, gross_amount: 0, total_discount: 0, net_amount: 0 });
            setItems([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!isOwner) return;
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab, date, mYear, mMonth, yYear, isOwner]);

    const cards = useMemo(() => ([
        { label: "จำนวนบิล", value: summary.payments_count },
        { label: "ยอดรวม (ก่อนส่วนลด)", value: `฿ ${Baht(summary.gross_amount)}` },
        { label: "ส่วนลดรวม", value: `฿ ${Baht(summary.total_discount)}` },
        { label: "ยอดสุทธิ", value: `฿ ${Baht(summary.net_amount)}` },
    ]), [summary]);

    function onExportCSV() {
        if (tab === "daily") {
            // ✅ เพิ่ม confirmed_by_name และยังเก็บ confirmed_by (id) ไว้ด้วย
            const headers = [
                "order_id", "order_date", "order_type", "order_status",
                "total_price", "payment_amount", "payment_method",
                "confirmed_by_name", "confirmed_by"
            ];
            const rows = items.map(it => [
                it.order_id,
                it.order_date,
                (it.order_type || "").toUpperCase(),
                it.order_status,
                it.total_price,
                it.price_amount,
                it.payment_method,
                it.confirmed_by_name ?? "",            // ✅ ชื่อพนักงาน
                it.confirmed_by ?? ""                  // ✅ id (เผื่อใช้เทียบเคียง)
            ]);
            rows.push([], ["SUMMARY"], ["payments_count", "gross_amount", "total_discount", "net_amount"]);
            rows.push([summary.payments_count, summary.gross_amount, summary.total_discount, summary.net_amount]);
            downloadCSV(`daily_${date}.csv`, headers, rows);
            return;
        }
        if (tab === "monthly") {
            const headers = ["date", "payments_count", "gross_amount", "total_discount", "net_amount"];
            const rows = items.map(it => [it.date, it.payments_count, it.gross_amount, it.total_discount, it.net_amount]);
            rows.push([], ["SUMMARY"], ["payments_count", "gross_amount", "total_discount", "net_amount"]);
            rows.push([summary.payments_count, summary.gross_amount, summary.total_discount, summary.net_amount]);
            downloadCSV(`monthly_${mYear}-${String(mMonth).padStart(2, "0")}.csv`, headers, rows);
            return;
        }
        // yearly
        const headers = ["year_month", "payments_count", "gross_amount", "total_discount", "net_amount"];
        const rows = items.map(it => [it.year_month, it.payments_count, it.gross_amount, it.total_discount, it.net_amount]);
        rows.push([], ["SUMMARY"], ["payments_count", "gross_amount", "total_discount", "net_amount"]);
        rows.push([summary.payments_count, summary.gross_amount, summary.total_discount, summary.net_amount]);
        downloadCSV(`yearly_${yYear}.csv`, headers, rows);
    }

    if (!isOwner) {
        return (
            <div className="p-4">
                <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-yellow-700">
                    หน้านี้สำหรับเจ้าของร้านเท่านั้น
                </div>
            </div>
        );
    }

    return (
        <div className="p-4">
            <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff; }
        }
      `}</style>

            <div className="flex items-center justify-between mb-3">
                <h1 className="text-2xl font-semibold">รายงานยอดขาย</h1>

                <div className="no-print flex gap-2">
                    <button onClick={() => window.print()} className="rounded-full border px-4 h-9 hover:bg-gray-50">
                        พิมพ์
                    </button>
                    <button onClick={onExportCSV} className="rounded-full border px-4 h-9 bg-red-600 text-white hover:bg-red-700">
                        Export CSV
                    </button>
                </div>
            </div>

            {/* Tabs */}
            <div className="no-print flex items-center gap-2 mb-3">
                {["daily", "monthly", "yearly"].map(t => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`rounded-full px-4 h-9 border ${tab === t ? "bg-red-600 text-white border-red-600" : "bg-white hover:bg-gray-50"}`}
                    >
                        {t === "daily" ? "รายวัน" : t === "monthly" ? "รายเดือน" : "รายปี"}
                    </button>
                ))}
            </div>

            {/* Filters */}
            <div className="no-print mb-4">
                {tab === "daily" && (
                    <div className="flex items-center gap-2">
                        <div className="text-sm text-gray-600">เลือกวัน:</div>
                        <input type="date" className="border rounded-md h-9 px-3"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                        />
                    </div>
                )}
                {tab === "monthly" && (
                    <div className="flex items-center gap-2">
                        <div className="text-sm text-gray-600">เลือกเดือน:</div>
                        <select className="border rounded-md h-9 px-2" value={mMonth} onChange={e => setMMonth(Number(e.target.value))}>
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                <option value={m} key={m}>{m.toString().padStart(2, "0")}</option>
                            ))}
                        </select>
                        <div className="text-sm text-gray-600">ปี:</div>
                        <input type="number" className="border rounded-md h-9 px-3 w-28" value={mYear} onChange={e => setMYear(Number(e.target.value || thisYear()))} />
                    </div>
                )}
                {tab === "yearly" && (
                    <div className="flex items-center gap-2">
                        <div className="text-sm text-gray-600">เลือกปี:</div>
                        <input type="number" className="border rounded-md h-9 px-3 w-28" value={yYear} onChange={e => setYYear(Number(e.target.value || thisYear()))} />
                    </div>
                )}
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                {[
                    { label: "จำนวนบิล", value: summary.payments_count },
                    { label: "ยอดรวม (ก่อนส่วนลด)", value: `฿ ${Baht(summary.gross_amount)}` },
                    { label: "ส่วนลดรวม", value: `฿ ${Baht(summary.total_discount)}` },
                    { label: "ยอดสุทธิ", value: `฿ ${Baht(summary.net_amount)}` },
                ].map((c, i) => (
                    <div key={i} className="rounded-2xl border bg-white p-4">
                        <div className="text-sm text-gray-500">{c.label}</div>
                        <div className="text-xl font-semibold mt-1">{c.value}</div>
                    </div>
                ))}
            </div>

            {/* Tables */}
            <div className="rounded-2xl border overflow-x-auto bg-white">
                {loading ? (
                    <div className="px-4 py-8 text-center text-gray-500">กำลังโหลด…</div>
                ) : err ? (
                    <div className="px-4 py-8 text-center text-red-600">{err}</div>
                ) : tab === "daily" ? (
                    <table className="min-w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left">เลขที่</th>
                                <th className="px-4 py-3 text-left">เวลา</th>
                                <th className="px-4 py-3 text-left">ประเภท</th>
                                <th className="px-4 py-3 text-left">สถานะ</th>
                                <th className="px-4 py-3 text-right">ยอดออเดอร์</th>
                                <th className="px-4 py-3 text-right">ชำระจริง</th>
                                <th className="px-4 py-3 text-left">วิธีชำระ</th>
                                <th className="px-4 py-3 text-left">ยืนยันโดย</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.length === 0 ? (
                                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">ไม่มีข้อมูลในวันที่เลือก</td></tr>
                            ) : items.map((r) => (
                                <tr key={r.order_id} className="border-t">
                                    <td className="px-4 py-3">#{r.order_id}</td>
                                    <td className="px-4 py-3">{String(r.order_date || "").replace("T", " ").slice(11, 19)}</td>
                                    <td className="px-4 py-3">{String(r.order_type || "").toUpperCase()}</td>
                                    <td className="px-4 py-3">{r.order_status}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.total_price)}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.price_amount)}</td>
                                    <td className="px-4 py-3">{r.payment_method}</td>
                                    <td className="px-4 py-3">
                                        {/* ✅ แสดงชื่อพนักงานถ้ามี ไม่งั้น fallback เป็น id/ขีด */}
                                        {r.confirmed_by_name ? r.confirmed_by_name : (r.confirmed_by ?? "-")}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : tab === "monthly" ? (
                    <table className="min-w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left">วันที่</th>
                                <th className="px-4 py-3 text-right">จำนวนบิล</th>
                                <th className="px-4 py-3 text-right">ยอดรวม</th>
                                <th className="px-4 py-3 text-right">ส่วนลดรวม</th>
                                <th className="px-4 py-3 text-right">ยอดสุทธิ</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.length === 0 ? (
                                <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">ไม่มีข้อมูลเดือนนี้</td></tr>
                            ) : items.map((r) => (
                                <tr key={r.date} className="border-t">
                                    <td className="px-4 py-3">{r.date}</td>
                                    <td className="px-4 py-3 text-right">{r.payments_count}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.gross_amount)}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.total_discount)}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.net_amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <table className="min-w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left">เดือน</th>
                                <th className="px-4 py-3 text-right">จำนวนบิล</th>
                                <th className="px-4 py-3 text-right">ยอดรวม</th>
                                <th className="px-4 py-3 text-right">ส่วนลดรวม</th>
                                <th className="px-4 py-3 text-right">ยอดสุทธิ</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.length === 0 ? (
                                <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">ไม่มีข้อมูลปีนี้</td></tr>
                            ) : items.map((r) => (
                                <tr key={r.year_month} className="border-t">
                                    <td className="px-4 py-3">{r.year_month}</td>
                                    <td className="px-4 py-3 text-right">{r.payments_count}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.gross_amount)}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.total_discount)}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(r.net_amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
