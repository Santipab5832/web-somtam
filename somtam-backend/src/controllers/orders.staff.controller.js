// src/controllers/orders.staff.controller.js
const pool = require('../utils/db');

function normalizeStatus(s) {
    const t = String(s || '').toLowerCase();
    if (t.startsWith('pend')) return 'Pending';
    if (t.startsWith('paid')) return 'Paid';
    if (t.startsWith('cancel')) return 'Cancelled';
    return null;
}

// GET /api/staff/orders?status=Pending|Paid|Cancelled  (ถ้าไม่ส่ง = ทั้งหมด)
exports.listForStaff = async (req, res, next) => {
    try {
        const st = normalizeStatus(req.query.status);
        const params = [];
        let where = '';
        if (st) { where = 'WHERE o.Order_status = ?'; params.push(st); }

        const [rows] = await pool.execute(
            `SELECT 
         o.Order_id   AS order_id,
         o.Order_date AS order_date,
         o.Order_type AS order_type,
         o.Order_status AS order_status,
         o.Total_price AS total_price,
         o.Customer_id AS customer_id
       FROM Orders o
       ${where}
       ORDER BY o.Order_id DESC`,
            params
        );

        res.json(rows);
    } catch (err) { next(err); }
};
