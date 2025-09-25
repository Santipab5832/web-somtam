// src/services/auth.js
import api from "../lib/api";

/**
 * ล็อกอิน
 * @param {{ role: 'owner'|'employee'|'customer', email: string, password: string }}
 * @returns {Promise<{ token: string, user: { id:string, name:string, email:string, role:string } }>}
 */
export async function login({ role, email, password }) {
    const r = await api.post("/auth/login", { role, email, password });
    const { token, user } = r.data || {};
    if (!token) throw new Error("Login response invalid");
    // เก็บ token + user ไว้ที่ localStorage
    localStorage.setItem("somtam_token", token);
    localStorage.setItem("somtam_user", JSON.stringify(user || {}));
    return { token, user };
}

/** ดึงผู้ใช้ปัจจุบันจาก localStorage */
export function getCurrentUser() {
    try {
        const raw = localStorage.getItem("somtam_user");
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

/** ล็อกเอาต์: ลบ token + user ออกจาก storage */
export function logout() {
    localStorage.removeItem("somtam_token");
    localStorage.removeItem("somtam_user");
}

/** ตรวจว่ามี token อยู่ไหม */
export function isAuthenticated() {
    return !!localStorage.getItem("somtam_token");
}
