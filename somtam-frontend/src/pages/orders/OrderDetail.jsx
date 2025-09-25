import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { getOrderDetail, staffUpdateOrderStatus } from "../../services/orders";
import { createPayment } from "../../services/payments";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function readRole() {
    const r1 = (localStorage.getItem("somtam_role") || "").toUpperCase();
    let r2 = "";
    try { r2 = (JSON.parse(localStorage.getItem("auth") || "null")?.user?.role || "").toUpperCase(); } catch { }
    const role = r1 || r2 || "";
    return role === "EMPLOYEE" ? "STAFF" : role;
}

export default function OrderDetail() {
    const { orderId } = useParams();
    const nav = useNavigate();
    const role = readRole();

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const [busy, setBusy] = useState(false);
    const [order, setOrder] = useState(null);
    const [items, setItems] = useState([]);

    const isStaff = role === "STAFF" || role === "OWNER";
    const total = useMemo(() => Number(order?.total_price || order?.Total_price || 0), [order]);
    const status = String(order?.order_status || order?.Order_status || "").toUpperCase();

    const BANK = { bankName: "K-Bank", accountName: "E-PAN TAMTAK CO., LTD.", accountNumber: "123-4-56789-0", qrUrl: "/uploads/qr.png" };

    async function load() {
        try {
            setErr(""); setLoading(true);
            const data = await getOrderDetail(orderId);
            const hdr = data?.order || data?.data || data || {};
            const lines = data?.items || data?.details || [];
            setOrder(hdr);
            setItems(Array.isArray(lines) ? lines : []);
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e.message || "โหลดรายละเอียดไม่สำเร็จ");
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => { load(); /* eslint-disable-next-line */ }, [orderId]);

    async function handleConfirmPaid() {
        try {
            if (busy || !isStaff) return;
            if (!confirm(`ยืนยันรับชำระเงินสำหรับออเดอร์ #${orderId} ?`)) return;
            setBusy(true);
            await createPayment({ order_id: Number(orderId), amount: total || 0, method: "Cash", discount: 0, paid_slip: null, receipt_number: null });
            await staffUpdateOrderStatus(orderId, "Paid");
            await load();
            alert("บันทึกชำระเงินและอัปเดตเป็น Paid สำเร็จ");
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ดำเนินการไม่สำเร็จ");
        } finally { setBusy(false); }
    }
    async function handleCancel() {
        try {
            if (busy || !isStaff) return;
            if (!confirm(`ยกเลิกออเดอร์ #${orderId} ?`)) return;
            setBusy(true);
            await staffUpdateOrderStatus(orderId, "Cancelled");
            await load();
            alert("อัปเดตเป็น Cancelled สำเร็จ");
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ดำเนินการไม่สำเร็จ");
        } finally { setBusy(false); }
    }

    return (
        <div className="p-4 max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-semibold">รายละเอียดออเดอร์ #{orderId}</h1>
                <div className="flex gap-2">
                    {status === "PAID" && (
                        <Link to={`/staff/receipt/${orderId}`} target="_blank" className="rounded-full border px-4 h-10 hover:bg-gray-50">
                            พิมพ์ใบเสร็จ
                        </Link>
                    )}
                    <button onClick={() => nav(-1)} className="rounded-full border px-4 h-10 hover:bg-gray-50">← กลับ</button>
                </div>
            </div>

            {err && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{err}</div>}

            {loading ? (
                <div className="text-gray-500">กำลังโหลด…</div>
            ) : !order ? (
                <div className="text-gray-500">ไม่พบข้อมูล</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* ซ้าย: รายการสินค้า */}
                    <div className="md:col-span-2 rounded-2xl border bg-white">
                        <div className="px-4 py-3 border-b bg-gray-50 font-medium">รายการสินค้า</div>
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50">
                                    <th className="px-4 py-3 text-left">สินค้า</th>
                                    <th className="px-4 py-3 text-right">จำนวน</th>
                                    <th className="px-4 py-3 text-right">ราคา/หน่วย</th>
                                    <th className="px-4 py-3 text-right">รวม</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.length === 0 ? (
                                    <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-500">ไม่มีรายการสินค้า</td></tr>
                                ) : items.map((it, idx) => {
                                    const name = it.product_name || it.Product_name || it.product_id || `#${idx + 1}`;
                                    const qty = Number(it.amount ?? it.quantity ?? 1);
                                    const unit = Number(it.price_each ?? it.unit_price ?? 0);
                                    return (
                                        <tr key={idx} className="border-t">
                                            <td className="px-4 py-3">{name}</td>
                                            <td className="px-4 py-3 text-right">x{qty}</td>
                                            <td className="px-4 py-3 text-right">{Baht(unit)} ฿</td>
                                            <td className="px-4 py-3 text-right">{Baht(qty * unit)} ฿</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot>
                                <tr className="border-t">
                                    <td className="px-4 py-3 text-right font-medium" colSpan={3}>ยอดรวม</td>
                                    <td className="px-4 py-3 text-right font-semibold">{Baht(total)} ฿</td>
                                </tr>
                            </tfoot>
                        </table>

                        <div className="px-4 py-3 border-t text-sm text-gray-600">
                            ประเภท: <span className="font-medium">{String(order?.order_type || order?.Order_type || "").toUpperCase()}</span>{' '}
                            | สถานะ: <span className="font-medium">{order?.order_status || order?.Order_status}</span>{' '}
                            | วันที่: <span className="font-medium">{String(order?.order_date || order?.Order_date || "").replace("T", " ").slice(0, 19)}</span>
                            {order?.customer_details && <> | หมายเหตุ: <span className="font-medium">{order.customer_details}</span></>}
                        </div>
                    </div>

                    {/* ขวา: ชำระเงิน/QR สำหรับพนักงาน */}
                    <div className="rounded-2xl border bg-white p-4">
                        <div className="font-medium mb-2">การชำระเงิน</div>

                        {isStaff ? (
                            <>
                                <div className="text-sm text-gray-700 mb-3">
                                    ธนาคาร: <b>{BANK.bankName}</b><br />
                                    ชื่อบัญชี: <b>{BANK.accountName}</b><br />
                                    เลขที่บัญชี: <b>{BANK.accountNumber}</b>
                                </div>
                                <div className="rounded-xl border p-3 mb-4 grid place-items-center bg-white">
                                    <img src={BANK.qrUrl} alt="QR" className="max-h-56 object-contain" />
                                </div>

                                <div className="flex gap-2">
                                    {status === "PENDING" && (
                                        <>
                                            <button
                                                onClick={handleConfirmPaid}
                                                disabled={busy}
                                                className={`rounded-full px-4 h-10 text-white ${busy ? "bg-green-400" : "bg-green-600 hover:bg-green-700"}`}>
                                                {busy ? "กำลังยืนยัน…" : "ยืนยันชำระเงิน"}
                                            </button>
                                            <button
                                                onClick={handleCancel}
                                                disabled={busy}
                                                className={`rounded-full px-4 h-10 text-white ${busy ? "bg-red-400" : "bg-red-600 hover:bg-red-700"}`}>
                                                {busy ? "กำลังยกเลิก…" : "ยกเลิก"}
                                            </button>
                                        </>
                                    )}
                                    {status !== "PENDING" && (
                                        <div className="rounded-full border px-4 h-10 inline-flex items-center bg-gray-50">
                                            สถานะ: {order?.order_status || order?.Order_status}
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="text-sm text-gray-600">รายการนี้ถูกบันทึกการชำระเงินโดยพนักงานแล้ว</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
