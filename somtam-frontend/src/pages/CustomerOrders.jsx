// src/pages/CustomerOrders.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getMyOrders } from "../services/orders";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

const TABS = ["All", "Pending", "Paid", "Cancelled"];

function readRole() {
    const r1 = (localStorage.getItem("somtam_role") || "").toUpperCase();
    let r2 = "";
    try {
        r2 = (JSON.parse(localStorage.getItem("auth") || "null")?.user?.role || "").toUpperCase();
    } catch { }
    return r1 || r2 || "";
}

export default function CustomerOrders() {
    const nav = useNavigate();
    const [tab, setTab] = useState("All");
    const [rows, setRows] = useState([]);
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);

    const role = readRole(); // OWNER/STAFF/CUSTOMER/''

    async function load(status) {
        try {
            setErr("");
            setLoading(true);
            const list = await getMyOrders(status);
            setRows(list);
        } catch (e) {
            console.error(e);
            setRows([]);
            setErr(e?.response?.data?.message || e.message || "โหลดคำสั่งซื้อไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        // 👉 รีไดเรกต์อัตโนมัติถ้าไม่ใช่ลูกค้า
        if (role === "STAFF" || role === "EMPLOYEE") {
            nav("/staff/orders", { replace: true });
            return;
        }
        if (role === "OWNER") {
            nav("/owner/orders", { replace: true });
            return;
        }
        // ลูกค้าจริงจึงโหลดข้อมูล
        load(tab);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab, role]);

    const empty = rows.length === 0;

    return (
        <div className="p-4 max-w-5xl mx-auto">
            <h1 className="text-2xl font-semibold mb-4">คำสั่งซื้อของฉัน</h1>

            <div className="flex items-center gap-2 mb-3">
                {TABS.map((t) => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`rounded-full px-4 h-9 border ${tab === t ? "bg-red-600 text-white border-red-600" : "bg-white hover:bg-gray-50"}`}
                    >
                        {t}
                    </button>
                ))}
            </div>

            {err && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {err}
                </div>
            )}

            <div className="rounded-2xl border overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left">เลขที่</th>
                            <th className="px-4 py-3 text-left">วันที่</th>
                            <th className="px-4 py-3 text-left">ประเภท</th>
                            <th className="px-4 py-3 text-left">สถานะ</th>
                            <th className="px-4 py-3 text-right">ยอดสุทธิ</th>
                            <th className="px-4 py-3 text-right">จัดการ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">กำลังโหลด…</td></tr>
                        ) : empty ? (
                            <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">ยังไม่มีคำสั่งซื้อ</td></tr>
                        ) : (
                            rows.map(o => (
                                <tr key={o.order_id} className="border-t">
                                    <td className="px-4 py-3">
                                        <Link to={`/orders/${o.order_id}`} className="text-blue-600 hover:underline">
                                            #{o.order_id}
                                        </Link>
                                    </td>
                                    <td className="px-4 py-3">{String(o.order_date || "").replace("T", " ").slice(0, 19)}</td>
                                    <td className="px-4 py-3">{o.order_type}</td>
                                    <td className="px-4 py-3">{o.order_status}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(o.total_price)}</td>
                                    <td className="px-4 py-3 text-right">
                                        <Link to={`/orders/${o.order_id}`} className="rounded-full border px-3 h-8 hover:bg-gray-50 inline-flex items-center">
                                            รายละเอียด
                                        </Link>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
