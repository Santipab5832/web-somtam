// src/controllers/payments.api.controller.js
const pool = require('../utils/db');
const { z } = require('zod');

// สร้างจ่ายเงิน
const createSchema = z.object({
    order_id: z.number().int().positive(),
    amount: z.number().nonnegative(),
    method: z.enum(['Online', 'Cash', 'OnlineQR', 'Onsite', 'QR']).default('Cash'),
    discount: z.number().nonnegative().optional().default(0),
    paid_slip: z.string().url().optional().nullable(),
    receipt_number: z.string().optional().nullable(),
});

exports.createPayment = async (req, res, next) => {
    try {
        const parsed = createSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ message: 'invalid payment payload', issues: parsed.error.issues });
        }
        const p = parsed.data;

        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            // ตรวจว่า order มีจริง + ดึงยอด
            const [[ord]] = await conn.execute(
                'SELECT Order_id, Total_price, Order_status FROM Orders WHERE Order_id = ? FOR UPDATE',
                [p.order_id]
            );
            if (!ord) {
                await conn.rollback(); conn.release();
                return res.status(404).json({ message: 'Order not found' });
            }

            // บันทึก Payment
            await conn.execute(
                `INSERT INTO Payments (order_id, price_amount, payment_method, discount, paid_slip, receipt_number, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW())`,
                [p.order_id, p.amount, p.method, p.discount ?? 0, p.paid_slip || null, p.receipt_number || null]
            );

            // อัปเดตสถานะออเดอร์ให้เป็น Paid
            await conn.execute(
                'UPDATE Orders SET Order_status = ? WHERE Order_id = ?',
                ['Paid', p.order_id]
            );

            await conn.commit(); conn.release();

            return res.status(201).json({ message: 'Payment saved and order marked as Paid' });
        } catch (e) {
            try { await conn.rollback(); } catch { }
            conn.release();
            return next(e);
        }
    } catch (err) {
        return next(err);
    }
};
