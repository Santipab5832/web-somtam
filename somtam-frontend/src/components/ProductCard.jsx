export default function ProductCard({ product, onAdd }) {
    return (
        <div className="rounded-2xl border bg-white overflow-hidden hover:shadow-md transition">
            <div className="aspect-[4/3] w-full bg-gray-100">
                <img
                    src={product.image_url || "https://placehold.co/600x450?text=No+Image"}
                    alt={product.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                />
            </div>
            <div className="p-4">
                <div className="font-semibold truncate">{product.name}</div>
                <div className="mt-1 text-gray-600">฿ {Number(product.price).toFixed(2)}</div>
                <button
                    onClick={() => onAdd?.(product)}
                    className="mt-3 w-full h-10 rounded-full bg-red-600 text-white font-semibold hover:bg-red-700"
                >
                    ใส่ตะกร้า
                </button>
            </div>
        </div>
    );
}
