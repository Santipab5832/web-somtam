// src/controllers/payments.controller.js
const pool = require('../utils/db');
const { z } = require('zod');

/** ดึงคอลัมน์ของตาราง Payments หนึ่งครั้ง (cache ไว้ในหน่วยความจำ) */
let PAY_COLS = null;
async function resolvePaymentCols() {
  if (PAY_COLS) return PAY_COLS;

  const conn = await pool.getConnection();
  try {
    const [[dbrow]] = await conn.query('SELECT DATABASE() AS db');
    const db = dbrow?.db;

    const [cols] = await conn.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'payments'`,
      [db]
    );
    const have = new Set(cols.map(c => c.COLUMN_NAME));
    const has = (name) => have.has(name) || have.has(name.toUpperCase()) || have.has(name.toLowerCase());

    // เลือกชื่อคอลัมน์ที่พบจริง (เผื่อบางเครื่องตัวพิมพ์เล็ก/ใหญ่ต่างกัน)
    const pick = (...names) => names.find(n => has(n)) || null;

    const mapping = {
      order_id: pick('order_id', 'Order_id'),
      price_amount: pick('price_amount', 'Price_amount', 'amount', 'Amount', 'price'),
      payment_method: pick('payment_method', 'Payment_method', 'method', 'Method'),
      discount: pick('discount', 'Discount'),
      paid_slip: pick('paid_slip', 'Paid_slip', 'proof_url', 'Proof_url', 'Slip_url'),
      receipt_number: pick('receipt_number', 'Receipt_number'),
      confirmed_by: pick('confirmed_by', 'Confirmed_by'),
      paid_at: pick('Payment_date', 'payment_date', 'paid_at', 'Paid_at', 'Created_at', 'created_at'), // จะใช้ NOW() ถ้าเป็น datetime
    };

    if (!mapping.order_id || !mapping.price_amount || !mapping.payment_method) {
      throw new Error('Payments table missing required columns (need order_id, price_amount, payment_method)');
    }

    PAY_COLS = mapping;
    return mapping;
  } finally {
    conn.release();
  }
}

/** schema รับค่าจาก FE — รองรับทั้ง key แบบเดิมและสำรอง */
const createSchema = z.object({
  order_id: z.coerce.number().int().positive(),
  price_amount: z.coerce.number().nonnegative().optional(),
  amount: z.coerce.number().nonnegative().optional(),          // เผื่อส่งชื่อ amount มา
  payment_method: z.enum(['Cash', 'Online', 'OnlineQR', 'Onsite', 'QR']).optional(),
  method: z.enum(['Cash', 'Online', 'OnlineQR', 'Onsite', 'QR']).optional(), // เผื่อส่งชื่อ method มา
  discount: z.coerce.number().nonnegative().optional().default(0),
  paid_slip: z.string().url().optional().nullable(),
  receipt_number: z.union([z.coerce.number(), z.string()]).optional().nullable(),
});

exports.create = async (req, res, next) => {
  try {
    // 1) ปรับ payload ให้เป็นรูปแบบเดียวกัน
    const parsed = createSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid payment payload', issues: parsed.error.issues });
    }
    const b = parsed.data;
    const amt = (b.price_amount ?? b.amount ?? 0);
    const mth = (b.payment_method ?? b.method ?? 'Cash');

    const cols = await resolvePaymentCols();

    // 2) สร้างคำสั่ง INSERT ตามคอลัมน์ที่มีจริง
    const fields = [];
    const placeholders = [];
    const params = [];

    // คอลัมน์หลัก
    fields.push(cols.order_id); placeholders.push('?'); params.push(b.order_id);
    fields.push(cols.price_amount); placeholders.push('?'); params.push(amt);
    fields.push(cols.payment_method); placeholders.push('?'); params.push(mth);

    // เสริม (ถ้ามี)
    if (cols.discount) { fields.push(cols.discount); placeholders.push('?'); params.push(b.discount ?? 0); }
    if (cols.paid_slip) { fields.push(cols.paid_slip); placeholders.push('?'); params.push(b.paid_slip ?? null); }
    if (cols.receipt_number) { fields.push(cols.receipt_number); placeholders.push('?'); params.push(b.receipt_number ?? null); }

    // ใส่ผู้บันทึก (ถ้ามีคอลัมน์ + เป็น STAFF/OWNER)
    const roleUp = String(req.user?.role || '').toUpperCase();
    if (cols.confirmed_by && (roleUp === 'STAFF' || roleUp === 'OWNER')) {
      fields.push(cols.confirmed_by);
      placeholders.push('?');
      // employee_id ของคุณเป็น VARCHAR(5) เช่น Emp00 จึงต้องเก็บเป็น string
      params.push(String(req.user.sub || '') || null);
    }

    // วันที่จ่ายเงิน: ถ้ามีคอลัมน์วันที่แบบ datetime ในตาราง ให้ใช้ NOW()
    if (cols.paid_at) {
      fields.push(cols.paid_at);
      placeholders.push('NOW()');
    }

    const sql = `INSERT INTO \`payments\` (${fields.join(',')}) VALUES (${placeholders.join(',')})`;
    const [r] = await pool.execute(sql, params);

    // ✅ ไม่เปลี่ยนสถานะ Orders ตรงนี้ — ต้องให้พนักงานกดยืนยันอีกชั้นตามฟลว์
    return res.status(201).json({
      message: 'Payment created',
      payment_id: r.insertId || null,
    });
  } catch (err) {
    return next(err);
  }
};
