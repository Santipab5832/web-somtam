// src/services/orders.js
import api from "../lib/api";

/* ---------------------- helpers ---------------------- */
function normStatus(s) {
  if (s == null) return undefined;

  // รองรับกรณีส่งมาเป็น object จาก UI เช่น { key: 'Pending', label: 'Pending' }
  if (typeof s === "object") {
    const cand = s?.key ?? s?.value ?? s?.status ?? s?.label;
    if (cand) s = cand;
  }

  const t = String(s).trim();

  // ถ้าเป็น “All/ทั้งหมด” ไม่ต้องส่งพารามิเตอร์
  if (/^all$/i.test(t) || t === "ทั้งหมด") return undefined;

  const U = t.toUpperCase();

  // ป้องกันสะกดเพี้ยน และรองรับภาษาไทย
  if (U === "PENDED") return "PENDING";
  if (U === "CANCEL") return "CANCELLED";
  if (t === "รอดำเนินการ") return "PENDING";
  if (t === "ชำระแล้ว") return "PAID";
  if (t === "ยกเลิก") return "CANCELLED";

  // ✅ เซ็ตที่ถูกต้อง
  const ALLOW = ["PENDING", "PAID", "CANCELLED"];
  if (ALLOW.includes(U)) return U;

  return U; // เผื่ออนาคตมีสถานะอื่น
}

/* ---------------------- ลูกค้า ---------------------- */

/** ดึงรายการคำสั่งซื้อของฉัน (option: status = 'PENDING' | 'PAID' | 'CANCELLED') */
export async function getMyOrders(status) {
  const params = {};
  const st = normStatus(status);
  if (st) params.status = st;
  const r = await api.get("/orders/my", { params });
  return Array.isArray(r.data) ? r.data : r.data?.orders || [];
}

/** รายละเอียดคำสั่งซื้อของฉัน */
export async function getMyOrderDetail(orderId) {
  const r = await api.get(`/orders/my/${encodeURIComponent(orderId)}`);
  return r.data;
}

/** ✅ alias เพื่อเข้ากันกับโค้ดเก่า */
export async function getOrder(orderId) {
  return getMyOrderDetail(orderId);
}

/** ฟังก์ชันตามแท็บประวัติ */
export async function getMyPendingOrders() {
  return getMyOrders("PENDING");
}
export async function getMyPaidOrders() {
  return getMyOrders("PAID");
}
export async function getMyCancelledOrders() {
  return getMyOrders("CANCELLED");
}

/** เช็คเอาต์จากตะกร้า → สร้างออเดอร์ */
export async function checkoutCart(cartId, payload = {}) {
  const r = await api.post(`/orders/checkout/${encodeURIComponent(cartId)}`, {
    order_type: payload.order_type ?? "ออนไลน์",
    customer_details: payload.customer_details ?? "",
    table_id: payload.table_id ?? null,
  });
  return r.data; // { order_id, subtotal, discount, total, ... }
}

/* ---------------------- พนักงาน / เจ้าของ ---------------------- */

/** รายการคำสั่งซื้อทั้งหมด (สำหรับ STAFF/OWNER) */
export async function staffListOrders(params = {}) {
  const r = await api.get("/orders/staff", { params });
  return Array.isArray(r.data) ? r.data : r.data?.orders || [];
}

/** รายละเอียดคำสั่งซื้อ (STAFF/OWNER) */
export async function staffGetOrder(orderId) {
  const r = await api.get(`/orders/staff/${encodeURIComponent(orderId)}`);
  return r.data;
}

/** อัปเดตสถานะคำสั่งซื้อ (STAFF/OWNER) */
export async function staffUpdateOrderStatus(orderId, nextStatus) {
  const r = await api.patch(
    `/orders/staff/${encodeURIComponent(orderId)}/status`,
    { status: String(nextStatus) } // 'Pending' | 'Paid' | 'Cancelled' (BE จะ normalize เอง)
  );
  return r.data;
}

export async function getOrderDetail(orderId) {
  const role = (localStorage.getItem("somtam_role") || "").toUpperCase();
  // ลองเรียกเส้นทาง staff ก่อนถ้าเป็น STAFF/OWNER
  if (role === "STAFF" || role === "OWNER" || role === "EMPLOYEE") {
    try {
      const { data } = await api.get(`/orders/staff/${orderId}`);
      return data;
    } catch (e) {
      // ตกลงไปลองเส้นทางลูกค้า
    }
  }
  // ลูกค้า / fallback
  const { data } = await api.get(`/orders/${orderId}`);
  return data;
}
