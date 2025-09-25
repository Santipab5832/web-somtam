import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { getOrderDetail } from "../../services/orders";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ReceiptPrint() {
    const { orderId } = useParams();
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const [order, setOrder] = useState(null);
    const [items, setItems] = useState([]);

    const total = useMemo(
        () => Number(order?.total_price || order?.Total_price || 0),
        [order]
    );

    useEffect(() => {
        (async () => {
            try {
                setErr(""); setLoading(true);
                const data = await getOrderDetail(orderId);
                const hdr = data?.order || data?.data || data || {};
                const lines = data?.items || data?.details || [];
                setOrder(hdr);
                setItems(Array.isArray(lines) ? lines : []);
                setTimeout(() => window.print(), 150); // auto print
            } catch (e) {
                console.error(e);
                setErr(e?.response?.data?.message || e.message || "โหลดข้อมูลไม่สำเร็จ");
            } finally {
                setLoading(false);
            }
        })();
    }, [orderId]);

    return (
        <div className="p-4">
            <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff; }
        }
        .rcpt {
          max-width: 420px; margin: 0 auto; background: #fff;
          border: 1px solid #e5e7eb; border-radius: 12px;
        }
        .rcpt .title { font-size: 18px; font-weight: 700; }
        .rcpt table { width: 100%; font-size: 13px; }
        .rcpt th, .rcpt td { padding: 6px 8px; }
        .rcpt tfoot td { font-weight: 600; }
      `}</style>

            <div className="no-print mb-3 flex justify-center">
                <button onClick={() => window.print()} className="rounded-full border px-4 h-10 hover:bg-gray-50">
                    พิมพ์
                </button>
            </div>

            <div className="rcpt p-4">
                <div className="text-center mb-2">
                    <div className="title">E-PAN TAMTAK</div>
                    <div className="text-xs text-gray-500">ใบเสร็จรับเงิน (Receipt)</div>
                </div>

                {!order || loading ? (
                    <div className="text-center text-gray-500 py-10">{err || "กำลังโหลด…"}</div>
                ) : (
                    <>
                        <div className="text-sm mb-2">
                            เลขที่ออเดอร์: <b>#{orderId}</b><br />
                            วันที่: <b>{String(order?.order_date || order?.Order_date || "").replace("T", " ").slice(0, 19)}</b><br />
                            ประเภท: <b>{String(order?.order_type || order?.Order_type || "").toUpperCase()}</b><br />
                            สถานะ: <b>{order?.order_status || order?.Order_status}</b>
                        </div>

                        <table className="border-t border-b">
                            <thead>
                                <tr className="bg-gray-50">
                                    <th className="text-left">สินค้า</th>
                                    <th className="text-right">จำนวน</th>
                                    <th className="text-right">ราคา</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.length === 0 ? (
                                    <tr><td colSpan={3} className="text-center text-gray-500 py-6">ไม่มีรายการสินค้า</td></tr>
                                ) : items.map((it, i) => {
                                    const name = it.product_name || it.Product_name || it.product_id || `#${i + 1}`;
                                    const qty = Number(it.amount ?? it.quantity ?? 1);
                                    const unit = Number(it.price_each ?? it.unit_price ?? 0);
                                    return (
                                        <tr key={i} className="border-t">
                                            <td>{name}</td>
                                            <td className="text-right">x{qty}</td>
                                            <td className="text-right">{Baht(qty * unit)} ฿</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot>
                                <tr className="border-t">
                                    <td colSpan={2} className="text-right">ยอดสุทธิ</td>
                                    <td className="text-right">{Baht(total)} ฿</td>
                                </tr>
                            </tfoot>
                        </table>

                        <div className="mt-3 text-center text-sm">ขอบคุณที่ใช้บริการ 🙏</div>
                    </>
                )}
            </div>
        </div>
    );
}
