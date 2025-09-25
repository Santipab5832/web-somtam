// src/pages/CustomerHome.jsx
import { useEffect, useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";
import MobileSidebar from "../components/MobileSidebar";
import ProductsGrid from "../components/ProductsGrid";
import api from "../lib/api";
import { addItem } from "../services/carts";

export default function CustomerHome() {
    const categories = [
        { key: "set", label: "ชุดเมนู" },
        { key: "somtam", label: "ส้มตำ" },
        { key: "snack", label: "ของทานเล่น" },
        { key: "drink", label: "เครื่องดื่ม" },
    ];

    const [activeCat, setActiveCat] = useState("somtam");
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [q, setQ] = useState("");

    const [products, setProducts] = useState([]);
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [errorProducts, setErrorProducts] = useState("");

    // โหลดสินค้าตามหมวด
    useEffect(() => {
        let ignore = false;
        (async () => {
            try {
                setLoadingProducts(true);
                setErrorProducts("");
                const resp = await api.get("/products", {
                    params: { category: activeCat.toUpperCase() },
                });
                const data = Array.isArray(resp.data) ? resp.data : resp.data.products || [];
                if (!ignore) setProducts(data);
            } catch (err) {
                console.error(err);
                if (!ignore) setErrorProducts(err?.response?.data?.message || "โหลดสินค้าไม่สำเร็จ");
            } finally {
                if (!ignore) setLoadingProducts(false);
            }
        })();
        return () => { ignore = true; };
    }, [activeCat]);

    // map ให้ frontend ใช้สะดวก
    const normProducts = useMemo(() => {
        return (products || []).map(p => ({
            id: p.Product_id ?? p.product_id ?? p.id,
            name: p.Product_name ?? p.product_name ?? p.productName ?? p.name ?? "",
            price: p.Price ?? p.price ?? 0,
            image_url: p.Image_url ?? p.image_url ?? p.imageUrl ?? "",
            category: p.Category ?? p.category ?? "",
            _raw: p,
        }));
    }, [products]);

    const filtered = useMemo(() => {
        const kw = q.trim().toLowerCase();
        if (!kw) return normProducts;
        return normProducts.filter(p => p.name.toLowerCase().includes(kw));
    }, [normProducts, q]);

    // เพิ่มลงตะกร้า
    async function handleAddToCart(product) {
        try {
            if (!product || !product.id) {
                return alert("ไม่พบสินค้าที่จะเพิ่มลงตะกร้า");
            }
            if (!localStorage.getItem("somtam_token")) {
                return alert("กรุณาเข้าสู่ระบบก่อน");
            }
            const pid = String(product.id || product._raw?.Product_id || product._raw?.product_id);
            const priceEach =
                Number(product.price ?? product._raw?.Price ?? product._raw?.price ?? 0) || undefined;

            await addItem(pid, 1, priceEach);
            alert("เพิ่มลงตะกร้าแล้ว");
        } catch (e) {
            console.error(e);
            alert(e?.response?.data?.message || "เพิ่มลงตะกร้าไม่สำเร็จ");
        }
    }

    return (
        <>
            <MobileSidebar
                open={mobileSidebarOpen}
                onClose={() => setMobileSidebarOpen(false)}
                categories={categories}
                activeKey={activeCat}
                onSelect={setActiveCat}
            />

            <div className="grid min-h-[calc(100vh-4rem)] grid-cols-1 md:grid-cols-12">
                <div className="hidden md:block md:col-span-3 xl:col-span-2 border-r bg-orange-50/40">
                    <Sidebar categories={categories} activeKey={activeCat} onSelect={setActiveCat} />
                </div>

                <main className="md:col-span-9 xl:col-span-10 p-6 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <h1 className="text-2xl md:text-3xl font-bold">หมวด: {activeCat}</h1>
                        <input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="ค้นหาเมนู…"
                            className="h-10 w-full sm:w-64 rounded-full border px-4"
                        />
                    </div>

                    {errorProducts && (
                        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                            {errorProducts}
                        </div>
                    )}

                    <ProductsGrid
                        loading={loadingProducts}
                        products={filtered}
                        onAdd={(p) => handleAddToCart(p)}
                    />
                </main>
            </div>
        </>
    );
}
