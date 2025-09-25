// src/services/reports.js
import api from "../lib/api";

/** รายวัน: GET /api/reports/daily?date=YYYY-MM-DD */
export async function getDailySales(date) {
    const params = {};
    if (date) params.date = date;
    const r = await api.get("/reports/daily", { params });
    return r.data;
}

/** รายเดือน: GET /api/reports/monthly?year=YYYY&month=MM */
export async function getMonthlySales(year, month) {
    const r = await api.get("/reports/monthly", { params: { year, month } });
    return r.data;
}

/** รายปี: GET /api/reports/yearly?year=YYYY */
export async function getYearlySales(year) {
    const r = await api.get("/reports/yearly", { params: { year } });
    return r.data;
}
