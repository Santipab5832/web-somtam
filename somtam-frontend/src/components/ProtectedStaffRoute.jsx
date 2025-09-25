// src/components/ProtectedStaffRoute.jsx
import { Navigate, useLocation } from "react-router-dom";

function readRole() {
    const r1 = (localStorage.getItem("somtam_role") || "").toUpperCase();
    let r2 = "";
    try { r2 = (JSON.parse(localStorage.getItem("auth") || "null")?.user?.role || "").toUpperCase(); } catch { }
    const role = r1 || r2 || "";
    return role === "EMPLOYEE" ? "STAFF" : role;
}

export default function ProtectedStaffRoute({ children }) {
    const token = localStorage.getItem("somtam_token");
    const role = readRole();
    const loc = useLocation();

    // ต้องล็อกอิน + เป็น STAFF หรือ OWNER เท่านั้น
    if (!token) return <Navigate to="/login" state={{ from: loc }} replace />;
    if (!["STAFF", "OWNER"].includes(role)) return <Navigate to="/" replace />;

    return children;
}
