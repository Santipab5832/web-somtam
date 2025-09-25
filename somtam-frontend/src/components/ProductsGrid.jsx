// src/components/ProductsGrid.jsx
export default function ProductsGrid({ products = [], loading = false, onAdd }) {
    if (loading) {
        return <div className="text-gray-500">กำลังโหลด…</div>;
    }
    if (!products || products.length === 0) {
        return <div className="text-gray-500">ไม่มีสินค้า</div>;
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((product, idx) => {
                const key = product.id ?? product._raw?.Product_id ?? product._raw?.product_id ?? idx;
                const name = product.name || "—";
                const price = Number(product.price || 0);
                const img = product.image_url || "";

                return (
                    <div key={key} className="rounded-2xl border overflow-hidden">
                        <div className="aspect-[4/3] bg-gray-100">
                            {img ? (
                                <img
                                    src={img}
                                    alt={name}
                                    className="h-full w-full object-cover"
                                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                                />
                            ) : null}
                        </div>
                        <div className="p-4 space-y-2">
                            <div className="font-medium line-clamp-1">{name}</div>
                            <div className="text-sm text-gray-600">฿ {price.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</div>
                            <button
                                className="mt-2 w-full rounded-full bg-red-600 text-white h-10 hover:bg-red-700"
                                onClick={() => onAdd?.(product)}
                            >
                                ใส่ตะกร้า
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
