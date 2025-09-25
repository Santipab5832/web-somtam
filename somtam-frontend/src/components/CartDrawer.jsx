import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

/**
 * แผงตะกร้า
 * props:
 *  - open, onClose
 *  - cartId
 *  - loader: async () => { items, total_price, total_items }
 */
export default function CartDrawer({ open, onClose, cartId, loader }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [totalPrice, setTotalPrice] = useState(0);

    useEffect(() => {
        if (!open || !cartId) return;
        let ignore = false;
        (async () => {
            try {
                setLoading(true);
                const { items, total_price } = await loader();
                if (!ignore) {
                    setItems(items);
                    setTotalPrice(total_price);
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        })();
        return () => { ignore = true; };
    }, [open, cartId, loader]);

    return (
        <>
            {/* Backdrop */}
            <div
                className={`fixed inset-0 bg-black/40 transition-opacity ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
                onClick={onClose}
            />
            {/* Slide-over */}
            <aside
                className={`fixed right-0 top-0 h-full w-full sm:w-[28rem] bg-white shadow-xl transition-transform duration-300
                    ${open ? 'translate-x-0' : 'translate-x-full'}`}
                aria-hidden={!open}
            >
                {/* Header */}
                <div className="flex items-center justify-between h-16 px-4 border-b">
                    <h2 className="text-lg font-semibold">ตะกร้าสินค้า</h2>
                    <button onClick={onClose} className="rounded-md px-3 py-1.5 hover:bg-gray-100">✕</button>
                </div>

                {/* Body */}
                <div className="h-[calc(100%-8rem)] overflow-y-auto p-4">
                    {loading ? (
                        <div className="text-gray-500">กำลังโหลด…</div>
                    ) : items.length === 0 ? (
                        <div className="text-gray-500">ยังไม่มีสินค้าในตะกร้า</div>
                    ) : (
                        <ul className="space-y-3">
                            {items.map((it) => (
                                <li key={it.cart_detail_id} className="flex items-center gap-3 border rounded-xl p-3">
                                    <div className="flex-1 min-w-0">
                                        <div className="font-medium truncate">{it.name || it.product_id}</div>
                                        <div className="text-sm text-gray-500">
                                            x{it.amount} • ฿{it.price_each.toFixed(2)}
                                        </div>
                                    </div>
                                    <div className="text-right font-semibold">฿{it.line_total.toFixed(2)}</div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* Footer */}
                <div className="h-16 flex items-center justify-between px-4 border-t">
                    <div className="text-lg font-bold">รวม: ฿{totalPrice.toFixed(2)}</div>
                    <button
                        disabled={items.length === 0}
                        onClick={() => {
                            onClose?.();          // ปิดแผงก่อน
                            navigate("/checkout"); // ไปหน้ายืนยันตะกร้า
                        }}
                        className="rounded-full bg-red-600 text-white px-5 py-2 disabled:opacity-50"
                    >
                        ยืนยันตะกร้า
                    </button>
                </div>
            </aside>
        </>
    );
}
