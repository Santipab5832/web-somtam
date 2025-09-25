// src/services/products.js
import api from "../lib/api";

// สร้างรหัสสินค้าแบบ S01..S99 (พอสำหรับเดโม)
export function genProductId() {
    const n = Math.floor(Math.random() * 100); // 0..99
    return "S" + String(n).padStart(2, "0");
}

// แปลงจากรูปแบบ DB -> รูปแบบที่ UI ใช้
function fromDB(row = {}) {
    return {
        id: row.product_id ?? row.Product_id ?? row.id ?? "",
        name: row.product_name ?? row.Product_name ?? row.name ?? "",
        price: row.price ?? row.Price ?? 0,
        description: row.description ?? row.Description ?? "",
        category: row.category ?? row.Category ?? "",
        image_url: row.image_url ?? row.Image_url ?? "",
        available:
            row.available_product ?? row.Available_product ?? row.available ?? false,
    };
}

// แปลงจากรูปแบบ UI -> payload ที่แบ็กเอนด์ต้องการ (snake_case)
function toDB(p = {}) {
    return {
        product_id: String(p.id || ""),
        product_name: String(p.name || ""),
        price: Number(p.price ?? 0),
        description: p.description ?? "",
        category: p.category ?? "",
        image_url: p.image_url ?? "",
        // แบ็กเอนด์ของคุณรับเป็น boolean หรือ 0/1 ได้ทั้งคู่
        available_product: Boolean(p.available),
    };
}

/* ---------- CRUD ---------- */

// ดึงสินค้าทั้งหมด
export async function fetchProducts() {
    const r = await api.get("/products");
    const rows = Array.isArray(r.data) ? r.data : r.data?.products || [];
    return rows.map(fromDB);
}

// เพิ่มสินค้าใหม่
export async function createProduct(productForm) {
    const payload = toDB(productForm);
    const r = await api.post("/products", payload);
    return r.data;
}

// แก้ไขสินค้า (ตาม id)
export async function updateProduct(productId, productForm) {
    const payload = toDB(productForm);
    const r = await api.put(`/products/${encodeURIComponent(productId)}`, payload);
    return r.data;
}

// ลบสินค้า
export async function deleteProduct(productId) {
    const r = await api.delete(`/products/${encodeURIComponent(productId)}`);
    return r.data;
}
