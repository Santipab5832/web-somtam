// src/services/staffOrders.js
import api from "../lib/api";

// ดึงออเดอร์สำหรับพนักงาน (ทั้งหมดหรือฟิลเตอร์สถานะ)
export async function fetchStaffOrders(status) {
    const r = await api.get('/staff/orders', { params: status ? { status } : {} });
    return Array.isArray(r.data) ? r.data.map(mapRow) : [];
}

function mapRow(r) {
    return {
        order_id: r.order_id ?? r.Order_id ?? r.id,
        order_date: r.order_date ?? r.Order_date,
        order_type: (r.order_type ?? r.Order_type ?? '').toUpperCase(),
        order_status: r.order_status ?? r.Order_status,
        total_price: Number(r.total_price ?? r.Total_price ?? 0),
        customer_id: r.customer_id ?? r.Customer_id ?? null,
    };
}

// ยืนยันรับเงินสด (หรือหน้าร้าน) → สร้าง payment แล้ว order จะถูก mark Paid อัตโนมัติ
export async function confirmCashPayment(order_id, amount) {
    const body = {
        order_id: Number(order_id),
        amount: Number(amount || 0),
        method: 'Cash',
        discount: 0,
        paid_slip: null,
        receipt_number: null,
    };
    const r = await api.post('/payments', body);
    return r.data;
}
