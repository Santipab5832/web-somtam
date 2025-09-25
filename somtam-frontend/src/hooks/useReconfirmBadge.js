// src/hooks/useReconfirmBadge.js
import { useCallback, useEffect, useRef, useState } from "react";
import api from "../lib/api";

/**
 * ดึง /reservations/my แล้วนับจำนวน derived_status = 'RECONFIRM_REQUIRED'
 * - รีเฟรชทุก 60 วิ
 * - รีเฟรชเมื่อกลับมาใช้งานแท็บ (visibilitychange)
 * คืนค่า { count, loading, refresh }
 */
export default function useReconfirmBadge() {
    const [count, setCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const timerRef = useRef(null);

    const refresh = useCallback(async () => {
        try {
            setLoading(true);
            const { data } = await api.get("/reservations/my");
            const n = Array.isArray(data)
                ? data.filter((r) => r?.derived_status === "RECONFIRM_REQUIRED").length
                : 0;
            setCount(n);
        } catch {
            // ไม่ล็อกอิน/401 → ไม่แสดงแบดจ์
            setCount(0);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // รอบแรก
        refresh();
        // interval 60 วิ
        timerRef.current = setInterval(refresh, 60 * 1000);

        // รีเฟรชเมื่อกลับมาโฟกัสแท็บ
        const onVis = () => {
            if (document.visibilityState === "visible") refresh();
        };
        document.addEventListener("visibilitychange", onVis);

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
            document.removeEventListener("visibilitychange", onVis);
        };
    }, [refresh]);

    return { count, loading, refresh };
}
