// src/pages/Cart.jsx
import { useEffect, useMemo, useState } from "react";
import { getCart } from "../services/carts";
import { useNavigate } from "react-router-dom";

function Baht(n) {
    return Number(n || 0).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

// อ่าน customer_id แบบเดียวกับ services/carts.js
function readAuthContext() {
    const token = localStorage.getItem("somtam_token") || "";
    const role = (localStorage.getItem("somtam_role") || "").toUpperCase();

    const legacy =
        localStorage.getItem("somtam_user_id") ||
        localStorage.getItem("somtam_customer_id");

    let authObj = null;
    try {
        authObj = JSON.parse(localStorage.getItem("auth") || "null");
    } catch {
        authObj = null;
    }

    const customerId =
        legacy ||
        authObj?.user?.Customer_id ||
        authObj?.user?.customer_id ||
        authObj?.user?.id ||
        null;

    return { token, role, customerId };
}

export default function CartPage() {
    const nav = useNavigate();
    const [cart, setCart] = useState(null);
    const [err, setErr] = useState("");

    const [auth, setAuth] = useState(() => readAuthContext());

    async function load() {
        try {
            setErr("");
            const c = await getCart(); // null ถ้ายังไม่มีตะกร้า
            setCart(c);
        } catch (e) {
            console.error(e);
            setErr(e?.response?.data?.message || e.message || "โหลดตะกร้าไม่สำเร็จ");
        }
    }

    // โหลดครั้งแรก + อัปเดต auth เมื่อมีการเปลี่ยนแปลง
    useEffect(() => {
        load();

        const onAuthUpdated = () => setAuth(readAuthContext());
        const onStorage = (e) => {
            if (!e || !e.key) return;
            if (["somtam_token", "somtam_role", "auth", "somtam_user_id", "somtam_customer_id"].includes(e.key)) {
                setAuth(readAuthContext());
            }
        };
        const onCartChanged = () => load();

        window.addEventListener("auth:updated", onAuthUpdated);
        window.addEventListener("storage", onStorage);
        window.addEventListener("cart:changed", onCartChanged);

        return () => {
            window.removeEventListener("auth:updated", onAuthUpdated);
            window.removeEventListener("storage", onStorage);
            window.removeEventListener("cart:changed", onCartChanged);
        };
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
                Number(it.line_total || Number(it.amount || 0) * Number(it.price_each || 0)),
        }));
    }, [cart]);

    const subtotal = useMemo(
        () => items.reduce((s, it) => s + it.line_total, 0),
        [items]
    );

    return (
        <div className="p-4 max-w-3xl mx-auto">
            <h1 className="text-2xl font-semibold mb-4">ตะกร้าของฉัน</h1>

            {err && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {err}
                </div>
            )}

            {!cart || (cart.items || []).length === 0 ? (
                <div className="rounded-xl border p-6 text-gray-600">ตะกร้าว่าง</div>
            ) : (
                <>
                    <div className="rounded-2xl border overflow-x-auto mb-4">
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

                    <div className="flex items-center justify-between">
                        <div className="text-lg">ยอดรวมสินค้า</div>
                        <div className="text-xl font-semibold">฿ {Baht(subtotal)}</div>
                    </div>

                    <div className="mt-4 flex justify-end">
                        <button
                            onClick={() => nav("/checkout")}
                            className="rounded-full bg-red-600 text-white px-5 h-11 hover:bg-red-700"
                        >
                            ชำระเงิน
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
