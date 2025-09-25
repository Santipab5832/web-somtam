// src/services/customers.js
import api from "../lib/api";

function norm(c) {
    return {
        id: c.Customer_id ?? c.customer_id ?? c.id ?? "",
        name: c.Customer_name ?? c.customer_name ?? c.name ?? "",
        email: c.Customer_email ?? c.customer_email ?? c.email ?? "",
        tel: c.Customer_tel ?? c.customer_tel ?? c.tel ?? "",
        image_url: c.Image_url ?? c.image_url ?? c.avatar_url ?? "",
        created_at: c.Created_at ?? c.created_at ?? null,
    };
}

export async function fetchCustomers() {
    const r = await api.get("/customers");
    const rows = Array.isArray(r.data) ? r.data : r.data?.customers || [];
    return rows.map(norm);
}

export async function createCustomer(body) {
    const payload = {
        customer_id: body.id,
        customer_name: body.name,
        customer_email: body.email,
        customer_tel: body.tel || null,
        image_url: body.image_url || null,
        password: body.password, // backend จะ hash เอง
    };
    const r = await api.post("/customers", payload);
    return norm(r.data?.customer || r.data);
}

export async function updateCustomer(id, body) {
    const payload = {
        customer_name: body.name,
        customer_email: body.email,
        customer_tel: body.tel || null,
        image_url: body.image_url || null,
        ...(body.password ? { password: body.password } : {}),
    };
    const r = await api.put(`/customers/${encodeURIComponent(id)}`, payload);
    return norm(r.data?.customer || r.data);
}

export async function deleteCustomer(id) {
    await api.delete(`/customers/${encodeURIComponent(id)}`);
    return true;
}

// ใช้ตอนต้องการ id ใหม่แบบ “Cusxx”
export function genCustomerId() {
    const n = Math.floor(Math.random() * 100);
    return "Cus" + String(n).padStart(2, "0");
}
