// src/services/employees.js
import api from "../lib/api";

// ดึงรายการพนักงาน (คืนคีย์แบบเดียวกับ backend: employee_id, employee_name,...)
export async function listEmployees() {
    const r = await api.get("/employees");
    return Array.isArray(r.data) ? r.data : [];
}

// สร้างพนักงาน (รับรูปแบบ employee_* โดยตรงจากฟอร์ม)
export async function createEmployee(payload) {
    const body = {
        employee_id: payload.employee_id,
        employee_name: payload.employee_name,
        employee_tel: payload.employee_tel || "",
        employee_email: payload.employee_email,
        employee_password: payload.employee_password, // จำเป็นตอนสร้าง
        hire_date: payload.hire_date || null,
        image_url: payload.image_url || null,
        employee_role: payload.employee_role || "STAFF",
    };
    return api.post("/employees", body);
}

// อัปเดตพนักงาน
export async function updateEmployee(employee_id, payload) {
    const body = {
        employee_name: payload.employee_name,
        employee_tel: payload.employee_tel,
        employee_email: payload.employee_email,
        hire_date: payload.hire_date || null,
        image_url: payload.image_url || null,
        employee_role: payload.employee_role,
    };
    if (payload.employee_password) {
        body.employee_password = payload.employee_password;
    }
    return api.put(`/employees/${encodeURIComponent(employee_id)}`, body);
}

// ลบพนักงาน
export async function deleteEmployee(employee_id) {
    return api.delete(`/employees/${encodeURIComponent(employee_id)}`);
}
