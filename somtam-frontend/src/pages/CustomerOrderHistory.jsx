// src/pages/CustomerOrderHistory.jsx
import { useEffect, useState } from "react";
import { getMyPaidOrders } from "../services/orders";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function CustomerOrderHistory() {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");

    async function load() {
        try {
            setLoading(true); setErr("");
            const list = await getMyPaidOrders(); // เฉพาะ Paid
            setRows(list);
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e.message || "โหลดประวัติการสั่งซื้อไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { load(); }, []);

    return (
        <div className="p-4 max-w-4xl mx-auto">
            <h1 className="text-2xl font-semibold mb-4">ประวัติการสั่งซื้อ (ชำระแล้ว)</h1>

            {err && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{err}</div>}

            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">เลขที่</th>
                            <th className="px-4 py-3 text-left">วันที่</th>
                            <th className="px-4 py-3 text-left">ประเภท</th>
                            <th className="px-4 py-3 text-left">สถานะ</th>
                            <th className="px-4 py-3 text-right">ยอดสุทธิ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">กำลังโหลด…</td></tr>
                        ) : rows.length === 0 ? (
                            <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">ยังไม่มีรายการที่ชำระแล้ว</td></tr>
                        ) : rows.map(o => (
                            <tr key={o.order_id} className="border-t">
                                <td className="px-4 py-3">#{o.order_id}</td>
                                <td className="px-4 py-3">{String(o.order_date || "").replace("T", " ").slice(0, 19)}</td>
                                <td className="px-4 py-3">{o.order_type}</td>
                                <td className="px-4 py-3">{o.order_status}</td>
                                <td className="px-4 py-3 text-right">฿ {Baht(o.total_price)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
