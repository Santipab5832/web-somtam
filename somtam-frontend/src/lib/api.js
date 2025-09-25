// src/lib/api.js
import axios from "axios";

/**
 * เลือก baseURL แบบปลอดภัย:
 * - ใช้ VITE_API_BASE ถ้ามี
 * - ไม่มีก็ fallback เป็น http://localhost:4000/api
 */
const BASE_URL =
  (typeof import.meta !== "undefined" &&
    import.meta.env &&
    import.meta.env.VITE_API_BASE) ||
  "http://localhost:4000/api";

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: false,
});

// ---- Request interceptor: แนบโทเคนแบบกันพัง ----
api.interceptors.request.use(
  (config) => {
    try {
      // token เก็บ 2 แบบ: somtam_token หรืออยู่ใน object auth.token (กันของเก่า)
      const token =
        localStorage.getItem("somtam_token") ||
        (() => {
          try {
            const a = JSON.parse(localStorage.getItem("auth") || "null");
            return a?.token || null;
          } catch {
            return null;
          }
        })();

      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // ignore
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ---- Response interceptor: แปลงข้อความ error ให้เข้าใจง่าย (ไม่โยนอะไรพิเศษ) ----
api.interceptors.response.use(
  (res) => res,
  (err) => {
    try {
      const status = err?.response?.status;
      if (status === 401 && !err.message) err.message = "กรุณาเข้าสู่ระบบก่อน";
      if (status === 403 && !err.message) err.message = "บัญชีนี้ไม่มีสิทธิ์เข้าถึง";
    } catch {
      // ignore
    }
    return Promise.reject(err);
  }
);

export default api;
