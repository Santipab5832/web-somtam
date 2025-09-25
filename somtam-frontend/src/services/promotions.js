import api from "../lib/api";

function normalize(p) {
    return {
        id: p.promotion_id,
        name: p.promotion_name,
        description: p.description || "",
        type: p.type,
        min_amount: p.min_amount ?? null,
        discount_percent: p.discount_percent ?? null,
        discount_amount: p.discount_amount ?? null,
        combo_items: p.combo_items ?? null,     // backend อาจส่ง array หรือ null
        combo_price: p.combo_price ?? null,
        start_date: p.start_date ? String(p.start_date).slice(0, 10) : "",
        end_date: p.end_date ? String(p.end_date).slice(0, 10) : "",
        is_active: !!p.is_active,
    };
}

function toPayload(f) {
    const comboItems =
        f.type === "COMBO"
            ? (f.combo_items || "")
                .split(",")
                .map(s => s.trim())
                .filter(Boolean)
            : null;

    return {
        promotion_id: f.id,
        promotion_name: f.name,
        description: f.description || "",
        type: f.type,
        min_amount: f.type === "PERCENT" || f.type === "FIXED" ? Number(f.min_amount || 0) : null,
        discount_percent: f.type === "PERCENT" ? Number(f.discount_percent || 0) : null,
        discount_amount: f.type === "FIXED" ? Number(f.discount_amount || 0) : null,
        combo_items: comboItems,
        combo_price: f.type === "COMBO" ? Number(f.combo_price || 0) : null,
        start_date: f.start_date || null,
        end_date: f.end_date || null,
        is_active: !!f.is_active,
    };
}

export async function fetchPromotions() {
    const r = await api.get("/promotions");
    const arr = Array.isArray(r.data) ? r.data : [];
    return arr.map(normalize);
}

export async function createPromotion(form) {
    const payload = toPayload(form);
    await api.post("/promotions", payload);
}

export async function updatePromotion(id, form) {
    const payload = toPayload(form);
    await api.put(`/promotions/${encodeURIComponent(id)}`, payload);
}

export async function deletePromotion(id) {
    await api.delete(`/promotions/${encodeURIComponent(id)}`);
}
