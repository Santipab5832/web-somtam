// src/pages/orders/OrdersHistory.jsx
import { useEffect, useMemo, useState } from "react";
import { fetchOrderHistory } from "../../services/orders";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function readCustomerId() {
    const legacy = localStorage.getItem("somtam_user_id") || localStorage.getItem("somtam_customer_id");
    let auth = null;
    try { auth = JSON.parse(localStorage.getItem("auth") || "null"); } catch { auth = null; }
    return (
        legacy ||
        auth?.user?.Customer_id ||
        auth?.user?.customer_id ||
        auth?.user?.id ||
        null
    );
}

export default function OrdersHistory() {
    const [rows, setRows] = useState([]);
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);

    const customerId = readCustomerId();

    async function load() {
        try {
            setErr(""); setLoading(true);
            if (!customerId) throw new Error("กรุณาเข้าสู่ระบบ (ไม่พบข้อมูลลูกค้า)");
            const list = await fetchOrderHistory(customerId);
            setRows(list);
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e.message || "โหลดประวัติคำสั่งซื้อไม่สำเร็จ");
            setRows([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { load(); }, []);

    const items = useMemo(() => {
        // เดาว่าข้อมูลที่ได้จะมีโครงสร้างประมาณนี้: { order_id, created_at, total, status, payment_method,... }
        return rows.map((o) => ({
            id: o.order_id || o.Order_id || o.id,
            created_at: o.created_at || o.Created_at || o.order_date || "",
            total: Number(o.total ?? o.Total ?? 0),
            status: o.status || o.Status || "-",
            payment_method: o.payment_method || o.Payment_method || "-",
            order_type: o.order_type || o.Order_type || "",
        }));
    }, [rows]);

    return (
        <div className="p-4 max-w-4xl mx-auto">
            <h1 className="text-2xl font-semibold mb-4">ประวัติคำสั่งซื้อ</h1>

            {err && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{err}</div>}

            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">เลขที่</th>
                            <th className="px-4 py-3 text-left">วันที่</th>
                            <th className="px-4 py-3 text-left">วิธีชำระ</th>
                            <th className="px-4 py-3 text-left">ประเภท</th>
                            <th className="px-4 py-3 text-left">สถานะ</th>
                            <th className="px-4 py-3 text-right">ยอดสุทธิ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">กำลังโหลด…</td></tr>
                        ) : items.length === 0 ? (
                            <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">ไม่มีประวัติคำสั่งซื้อ</td></tr>
                        ) : items.map(o => (
                            <tr key={o.id} className="border-t">
                                <td className="px-4 py-3">{o.id}</td>
                                <td className="px-4 py-3">{String(o.created_at || "").replace("T", " ").slice(0, 19)}</td>
                                <td className="px-4 py-3">{o.payment_method}</td>
                                <td className="px-4 py-3">{o.order_type || "-"}</td>
                                <td className="px-4 py-3">{o.status}</td>
                                <td className="px-4 py-3 text-right">฿ {Baht(o.total)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
