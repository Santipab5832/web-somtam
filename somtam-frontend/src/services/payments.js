// src/services/payments.js
import api from "../lib/api";

/**
 * บันทึกการชำระเงิน
 * ฝั่ง backend ที่คุณมีตอนนี้ payments.controller.js รับ:
 *  - order_id: number
 *  - price_amount: number
 *  - payment_method: 'Cash' | 'Online'
 *  - discount?: number (default 0)
 *  - paid_slip?: string | null
 *  - receipt_number?: number | null
 */
export async function createPayment({
    order_id,
    amount,
    method = "Online",
    discount = 0,
    paid_slip = null,
    receipt_number = null,
}) {
    const body = {
        order_id: Number(order_id),
        price_amount: Number(amount),
        payment_method: method, // ต้องตรงกับ controller ('Cash'|'Online')
        discount: Number(discount || 0),
        paid_slip,
        receipt_number,
    };
    const r = await api.post("/payments", body);
    return r.data;
}
