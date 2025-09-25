// src/lib/imageUrl.js
const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";

// ตัด /api ออกเพื่อให้เหลือ origin ของรูป (เช่น http://localhost:4000)
const API_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export function toImageUrl(value) {
    if (!value) return "";

    // กัน backslash จากวินโดวส์
    let v = String(value).trim().replace(/\\/g, "/");

    // กรณีเป็น URL เต็มอยู่แล้ว
    if (/^https?:\/\//i.test(v)) return v;

    // กรณีขึ้นต้นด้วย /uploads หรือ uploads
    if (v.startsWith("/uploads/")) return `${API_ORIGIN}${v}`;
    if (v.startsWith("uploads/")) return `${API_ORIGIN}/${v}`;

    // กรณีเป็นแค่ชื่อไฟล์ (เช่น 1755xxx.png)
    if (/^[\w.\-]+$/.test(v)) return `${API_ORIGIN}/uploads/${v}`;

    // อย่างอื่นที่ไม่แน่ใจ: ลองต่อกับ origin ให้เลย
    return `${API_ORIGIN}/${v.replace(/^\//, "")}`;
}
