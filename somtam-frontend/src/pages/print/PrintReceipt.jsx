// หน้าใบเสร็จสำหรับพิมพ์ (เปิดแท็บใหม่)
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { getOrderDetail } from "../../services/orders";

function Baht(n) { return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

export default function PrintReceipt() {
    const { orderId } = useParams();
    const [loading, setLoading] = useState(true);
    const [order, setOrder] = useState(null);
    const [items, setItems] = useState([]);

    const total = useMemo(() => Number(order?.total_price || order?.Total_price || 0), [order]);

    useEffect(() => {
        (async () => {
            try {
                const data = await getOrderDetail(orderId);
                const hdr = data?.order || data?.data || data || {};
                const lines = data?.items || data?.details || [];
                setOrder(hdr);
                setItems(Array.isArray(lines) ? lines : []);
            } finally {
                setLoading(false);
                setTimeout(() => window.print(), 300); // auto print
            }
        })();
    }, [orderId]);

    return (
        <div className="p-6 print:p-4">
            <style>{`
        @media print {
          .no-print { display:none !important; }
          body { background:white; }
          @page { size: A5; margin: 10mm; }
        }
      `}</style>

            <div className="max-w-md mx-auto text-sm">
                <h1 className="text-center text-lg font-semibold">E-PAN TAMTAK</h1>
                <div className="text-center text-xs mb-4">ใบเสร็จรับเงิน</div>

                <div className="flex justify-between text-xs mb-2">
                    <div>เลขที่ออเดอร์: <b>#{orderId}</b></div>
                    <div>วันที่: <b>{String(order?.order_date || order?.Order_date || "").replace("T", " ").slice(0, 19)}</b></div>
                </div>

                <table className="w-full text-xs">
                    <thead>
                        <tr>
                            <th className="text-left py-1 border-b">สินค้า</th>
                            <th className="text-right py-1 border-b">จำนวน</th>
                            <th className="text-right py-1 border-b">ราคา</th>
                            <th className="text-right py-1 border-b">รวม</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={4} className="py-6 text-center">กำลังโหลด…</td></tr>
                        ) : items.length === 0 ? (
                            <tr><td colSpan={4} className="py-6 text-center">ไม่มีรายการสินค้า</td></tr>
                        ) : items.map((it, idx) => {
                            const name = it.product_name || it.Product_name || it.product_id || `#${idx + 1}`;
                            const qty = Number(it.amount ?? it.quantity ?? 1);
                            const unit = Number(it.price_each ?? it.unit_price ?? 0);
                            return (
                                <tr key={idx}>
                                    <td className="py-1">{name}</td>
                                    <td className="py-1 text-right">x{qty}</td>
                                    <td className="py-1 text-right">{Baht(unit)}</td>
                                    <td className="py-1 text-right">{Baht(qty * unit)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td className="pt-2 text-right font-medium" colSpan={3}>ยอดสุทธิ</td>
                            <td className="pt-2 text-right font-semibold">{Baht(total)}</td>
                        </tr>
                    </tfoot>
                </table>

                <div className="no-print mt-4 text-center">
                    <button onClick={() => window.print()} className="rounded-full border px-4 h-10 hover:bg-gray-50">พิมพ์อีกครั้ง</button>
                </div>
            </div>
        </div>
    );
}
