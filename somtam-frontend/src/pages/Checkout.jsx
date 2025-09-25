// src/pages/Checkout.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { getCart, clearCartLocal } from "../services/carts";
import { checkoutCart } from "../services/orders";
import { createPayment } from "../services/payments";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

export default function Checkout() {
    const nav = useNavigate();

    const [cart, setCart] = useState(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");

    // ฟอร์มชำระเงิน (ลูกค้า = Online เท่านั้น)
    const [method] = useState("Online");
    const [note, setNote] = useState("");
    const [slipUrl, setSlipUrl] = useState("");

    async function loadCart() {
        try {
            setErr("");
            const c = await getCart();
            if (!c || !c.items || c.items.length === 0) {
                setCart(null);
            } else {
                setCart(c);
            }
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || "โหลดตะกร้าไม่สำเร็จ");
            setCart(null);
        }
    }

    useEffect(() => {
        loadCart();
    }, []);

    const items = useMemo(() => {
        const arr = cart?.items || [];
        return arr.map((it) => ({
            id: it.cart_detail_id,
            product_id: it.product_id,
            name: it.product_name || it.Product_name || it.product_id,
            amount: Number(it.amount || 0),
            price_each: Number(it.price_each || 0),
            line_total:
                Number(it.line_total || 0) ||
                Number(it.amount || 0) * Number(it.price_each || 0),
        }));
    }, [cart]);

    const subtotal = useMemo(
        () => items.reduce((s, it) => s + it.line_total, 0),
        [items]
    );

    async function uploadSlip(file) {
        const fd = new FormData();
        fd.append("file", file);
        const r = await api.post("/uploads/image", fd, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return r.data?.url || "";
    }

    async function handleSubmit(e) {
        e.preventDefault();
        try {
            if (!cart?.cart_id) return alert("ยังไม่มีตะกร้า");
            if (!slipUrl) {
                const ok = confirm("ยังไม่ได้แนบสลิปโอนเงิน ต้องการดำเนินการต่อหรือไม่?");
                if (!ok) return;
            }

            setBusy(true);

            // 1) Checkout -> สร้าง Orders (และฝั่ง BE จะล้างตะกร้าให้แล้ว)
            const co = await checkoutCart(cart.cart_id, {
                order_type: "ออนไลน์",
                customer_details: note || "",
                table_id: null,
            });

            // 2) สร้าง Payment
            await createPayment({
                order_id: co.order_id,
                amount: co.total,
                method: "Online",
                discount: 0,
                paid_slip: slipUrl || null,
                receipt_number: null,
            });

            // 3) เคลียร์ cart ฝั่ง client + แจ้ง Header ให้รีเฟรช
            clearCartLocal();
            window.dispatchEvent(new Event("cart:changed"));

            alert(`ชำระเงินสำเร็จ! ออเดอร์ #${co.order_id} ยอดสุทธิ ฿${Baht(co.total)}`);

            // ✅ เปลี่ยนปลายทางเป็น "หน้าหลัก"
            nav("/");
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "ชำระเงินไม่สำเร็จ");
        } finally {
            setBusy(false);
            loadCart();
        }
    }

    return (
        <div className="p-4 max-w-4xl mx-auto">
            <h1 className="text-2xl font-semibold mb-4">ชำระเงิน</h1>

            {err && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {err}
                </div>
            )}

            {!cart || items.length === 0 ? (
                <div className="rounded-xl border p-6 text-gray-600">ตะกร้าว่าง</div>
            ) : (
                <>
                    {/* สรุปรายการ */}
                    <div className="rounded-2xl border overflow-x-auto mb-6">
                        <table className="min-w-full text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-4 py-3 text-left">สินค้า</th>
                                    <th className="px-4 py-3 text-right">จำนวน</th>
                                    <th className="px-4 py-3 text-right">ราคา/หน่วย</th>
                                    <th className="px-4 py-3 text-right">รวม</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((it) => (
                                    <tr key={it.id} className="border-t">
                                        <td className="px-4 py-3">{it.name}</td>
                                        <td className="px-4 py-3 text-right">{it.amount}</td>
                                        <td className="px-4 py-3 text-right">฿ {Baht(it.price_each)}</td>
                                        <td className="px-4 py-3 text-right">฿ {Baht(it.line_total)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* รวมเงิน */}
                    <div className="flex items-center justify-between mb-6">
                        <div className="text-lg">ยอดรวมสินค้า</div>
                        <div className="text-xl font-semibold">฿ {Baht(subtotal)}</div>
                    </div>

                    {/* ฟอร์มชำระเงิน */}
                    <form className="space-y-4" onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="md:col-span-2">
                                <label className="block text-sm mb-1">หมายเหตุ (ถ้ามี)</label>
                                <input
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    className="w-full rounded-lg border px-3 h-10"
                                    placeholder="เช่น ไม่เผ็ด, ส่งหลัง 12:30"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm mb-1">แนบสลิปโอนเงิน (ถ้ามี)</label>
                            <div className="flex items-center gap-3">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        try {
                                            const url = await uploadSlip(file);
                                            setSlipUrl(url);
                                        } catch (err) {
                                            console.error(err);
                                            alert(err?.response?.data?.message || "อัปโหลดสลิปไม่สำเร็จ");
                                        }
                                    }}
                                />
                                {slipUrl && (
                                    <a
                                        href={slipUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-sm text-blue-600 underline"
                                    >
                                        ดูสลิป
                                    </a>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                type="submit"
                                disabled={busy}
                                className="rounded-full bg-red-600 text-white px-5 h-11 hover:bg-red-700 disabled:opacity-60"
                            >
                                {busy ? "กำลังดำเนินการ…" : "ยืนยันชำระเงิน"}
                            </button>
                        </div>
                    </form>
                </>
            )}
        </div>
    );
}
