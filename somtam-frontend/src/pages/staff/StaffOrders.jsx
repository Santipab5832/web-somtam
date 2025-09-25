import { useEffect, useState } from "react";
import { staffListOrders, staffUpdateOrderStatus } from "../../services/orders";
import { createPayment } from "../../services/payments";
import { Link } from "react-router-dom";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const TABS = ["All", "Pending", "Paid", "Cancelled"];

function readRole() {
    const r1 = (localStorage.getItem("somtam_role") || "").toUpperCase();
    let r2 = "";
    try { r2 = (JSON.parse(localStorage.getItem("auth") || "null")?.user?.role || "").toUpperCase(); } catch { }
    const role = r1 || r2 || "";
    return role === "EMPLOYEE" ? "STAFF" : role;
}

export default function StaffOrders() {
    const [tab, setTab] = useState("Pending");
    const [rows, setRows] = useState([]);
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);
    const [busyId, setBusyId] = useState(null);

    const role = readRole();

    async function load(status) {
        try {
            setErr("");
            setLoading(true);
            const list = await staffListOrders({ status });
            setRows(Array.isArray(list) ? list : []);
        } catch (e) {
            console.error(e);
            setRows([]);
            setErr(e?.response?.data?.message || e.message || "โหลดคำสั่งซื้อไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!["STAFF", "OWNER"].includes(role)) {
            setErr("หน้านี้สำหรับพนักงาน/เจ้าของเท่านั้น");
            setRows([]);
            return;
        }
        load(tab);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab, role]);

    async function confirmPaid(o) {
        try {
            if (!o?.order_id || busyId) return;
            const ok = confirm(`ยืนยันรับชำระเงินสำหรับออเดอร์ #${o.order_id} ?`);
            if (!ok) return;
            setBusyId(o.order_id);

            await createPayment({
                order_id: o.order_id,
                amount: o.total_price || 0,
                method: "Cash",
                discount: 0,
                paid_slip: null,
                receipt_number: null,
            });

            await staffUpdateOrderStatus(o.order_id, "Paid");
            await load(tab);
            alert("บันทึกชำระเงินและอัปเดตสถานะเป็น Paid สำเร็จ");
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ดำเนินการไม่สำเร็จ");
        } finally {
            setBusyId(null);
        }
    }

    async function cancelOrder(o) {
        try {
            if (!o?.order_id || busyId) return;
            const ok = confirm(`ยกเลิกออเดอร์ #${o.order_id} ?`);
            if (!ok) return;
            setBusyId(o.order_id);
            await staffUpdateOrderStatus(o.order_id, "Cancelled");
            await load(tab);
            alert("อัปเดตสถานะเป็น Cancelled สำเร็จ");
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "อัปเดตสถานะไม่สำเร็จ");
        } finally {
            setBusyId(null);
        }
    }

    const empty = !loading && rows.length === 0;

    function ActionButtons({ o }) {
        const statusU = String(o?.order_status || "").toUpperCase();
        const disabled = busyId === o.order_id;

        return (
            <div className="flex justify-end gap-2">
                {/* รายละเอียด: โชว์เสมอ เพื่อเข้าหน้า OrderDetail */}
                <Link
                    to={`/staff/orders/${o.order_id}`}
                    className={`rounded-full border px-3 h-8 inline-flex items-center ${disabled ? "pointer-events-none opacity-60" : "hover:bg-gray-50"}`}
                >
                    รายละเอียด
                </Link>

                {/* ถ้า PENDING → แสดงยืนยัน/ยกเลิก */}
                {statusU === "PENDING" && (
                    <>
                        <button
                            disabled={disabled}
                            onClick={() => confirmPaid(o)}
                            className={`rounded-full px-3 h-8 text-white ${disabled ? "bg-green-400" : "bg-green-600 hover:bg-green-700"}`}
                        >
                            {disabled ? "กำลังยืนยัน…" : "ยืนยันชำระเงิน"}
                        </button>
                        <button
                            disabled={disabled}
                            onClick={() => cancelOrder(o)}
                            className={`rounded-full px-3 h-8 text-white ${disabled ? "bg-red-400" : "bg-red-600 hover:bg-red-700"}`}
                        >
                            {disabled ? "กำลังยกเลิก…" : "ยกเลิก"}
                        </button>
                    </>
                )}

                {/* ถ้า PAID → แสดงปุ่มพิมพ์ใบเสร็จ */}
                {statusU === "PAID" && (
                    <Link
                        to={`/staff/receipt/${o.order_id}`}
                        target="_blank"
                        className="rounded-full border px-3 h-8 inline-flex items-center hover:bg-gray-50"
                    >
                        พิมพ์ใบเสร็จ
                    </Link>
                )}
            </div>
        );
    }

    return (
        <div className="p-4 max-w-6xl mx-auto">
            <h1 className="text-2xl font-semibold mb-4">ออเดอร์ (พนักงาน)</h1>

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
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{err}</div>
            )}

            <div className="rounded-2xl border overflow-x-auto bg-white">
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
                            <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">กำลังโหลด…</td></tr>
                        ) : empty ? (
                            <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">ไม่พบออเดอร์ตามเงื่อนไข</td></tr>
                        ) : (
                            rows.map((o) => (
                                <tr key={o.order_id} className="border-t">
                                    <td className="px-4 py-3">#{o.order_id}</td>
                                    <td className="px-4 py-3">{String(o.order_date || "").replace("T", " ").slice(0, 19)}</td>
                                    <td className="px-4 py-3">{String(o.order_type || "").toUpperCase()}</td>
                                    <td className="px-4 py-3">{o.order_status}</td>
                                    <td className="px-4 py-3 text-right">฿ {Baht(o.total_price)}</td>
                                    <td className="px-4 py-3"><ActionButtons o={o} /></td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
