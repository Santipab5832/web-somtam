// // src/components/ProtectedOwnerRoute.jsx
// import { Navigate } from "react-router-dom";
// import { isAuthenticated, getCurrentUser } from "../services/auth";

// export default function ProtectedOwnerRoute({ children }) {
//     if (!isAuthenticated()) return <Navigate to="/" replace />;
//     const u = getCurrentUser();
//     if (!u || u.role !== "OWNER") return <Navigate to="/" replace />;
//     return children;
// }

// src/components/ProtectedOwnerRoute.jsx
import { Navigate, useLocation } from "react-router-dom";

export default function ProtectedOwnerRoute({ children }) {
  const token = localStorage.getItem("somtam_token");
  const role  = (localStorage.getItem("somtam_role") || "").toUpperCase();
  const loc = useLocation();

  if (!token || role !== "OWNER") {
    return <Navigate to="/login" replace state={{ from: loc }} />;
  }
  return children;
}
