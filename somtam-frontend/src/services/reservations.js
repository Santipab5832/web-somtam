// src/services/reservations.js
import api from "../lib/api";

// รอบเวลามาตรฐาน
export const RESERVE_SLOTS = [
    "09:00-11:00",
    "11:00-13:00",
    "13:00-15:00",
    "15:00-17:00",
    "17:00-19:00",
    "19:00-21:00",
];

// ==================== ลูกค้า ====================
export async function getAvailability(date, slot) {
    const { data } = await api.get("/reservations/availability", { params: { date, slot } });
    return data; // [{table_id, capacity, status}]
}

export async function uploadSlip(file) {
    const fd = new FormData();
    fd.append("image", file);
    const { data } = await api.post("/uploads/image", fd, {
        headers: { "Content-Type": "multipart/form-data" },
    });
    return data?.url || data?.path || data;
}

export async function createReservation({ table_id, date, slot_label, reservation_slip }) {
    const { data } = await api.post("/reservations", { table_id, date, slot_label, reservation_slip });
    return data;
}

export async function getMyReservations() {
    const { data } = await api.get("/reservations/my");
    return data;
}

export async function reconfirmReservation(reservation_id) {
    const { data } = await api.patch(`/reservations/${reservation_id}/confirm`);
    return data;
}

export async function cancelMyReservation(reservation_id, reason) {
    const { data } = await api.patch(`/reservations/${reservation_id}/cancel/my`, { reason });
    return data;
}

// ==================== พนักงาน/เจ้าของ ====================
// เพิ่ม arg q และส่งเป็น params
export async function getReservationsToday({ date, slot, status, q } = {}) {
    const params = {};
    if (date) params.date = date;
    if (slot) params.slot = slot;
    if (status) params.status = status;
    if (q && q.trim()) params.q = q.trim();

    const { data } = await api.get("/reservations/today", { params });
    return data;
}


export async function verifyReservation(reservation_id) {
    const { data } = await api.patch(`/reservations/${reservation_id}/verify`);
    return data;
}

export async function finalConfirmReservation(reservation_id) {
    const { data } = await api.patch(`/reservations/${reservation_id}/final-confirm`);
    return data;
}

export async function staffCancelReservation(reservation_id, reason) {
    const { data } = await api.patch(`/reservations/${reservation_id}/cancel`, { reason });
    return data;
}
