// src/controllers/orders.api.controller.js
const pool = require('../utils/db');
const { z } = require('zod');

/** Cache โครงสร้างคอลัมน์ของตาราง Orders */
let ORD_COLS = null;
async function resolveOrderCols() {
    if (ORD_COLS) return ORD_COLS;

    const conn = await pool.getConnection();
    try {
        const [[dbrow]] = await conn.query('SELECT DATABASE() AS db');
        const db = dbrow?.db;

        const [cols] = await conn.execute(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'Orders'`,
            [db]
        );
        const have = new Set(cols.map(c => c.COLUMN_NAME));
        const pick = (...names) => names.find(n => have.has(n)) || null;

        const mapping = {
            order_id: pick('Order_id', 'order_id', 'ID', 'Id'),
            customer_id: pick('Customer_id', 'customer_id', 'Cus_id'),
            order_date: pick('Order_date', 'order_date', 'Created_at', 'created_at', 'Create_date'),
            order_type: pick('Order_type', 'order_type', 'Type'),
            order_status: pick('Order_status', 'order_status', 'Status'),
            total_price: pick('Total_price', 'total_price', 'Total', 'total', 'Price_total'),
            discount: pick('Discount', 'discount', 'Discount_amount', 'Discount_price'),
            customer_details: pick('Customer_details', 'customer_details', 'Note', 'Remark'),
            table_id: pick('Table_id', 'table_id', 'TableID'),
        };

        if (!mapping.customer_id || !mapping.order_date || !mapping.order_type || !mapping.order_status || !mapping.total_price) {
            throw new Error('Orders table missing required columns (need at least Customer_id, Order_date, Order_type, Order_status, Total_price)');
        }

        ORD_COLS = mapping;
        return mapping;
    } finally {
        conn.release();
    }
}

/** แปลงคำว่า "ออนไลน์"/"หน้าร้าน" → ค่าเก็บใน DB */
function normalizeOrderType(input) {
    const t = String(input || '').trim().toLowerCase();
    if (t === 'ออนไลน์' || t === 'online') return 'ONLINE';
    if (t === 'หน้าร้าน' || t === 'onsite' || t === 'on_site' || t === 'on-site') return 'ONSITE';
    return 'ONLINE';
}

/** แปลงสถานะจาก query ให้ตรง enum ใน DB */
function normalizeStatusForDB(input) {
    if (input == null) return 'All';
    const raw = String(input).trim();
    const U = raw.toUpperCase();
    // ภาษาไทย
    if (raw === 'รอดำเนินการ') return 'Pending';
    if (raw === 'ชำระแล้ว') return 'Paid';
    if (raw === 'ยกเลิก') return 'Cancelled';
    if (raw === 'ทั้งหมด') return 'All';
    // อังกฤษ แบบ upper-case จาก FE
    if (U === 'PENDING') return 'Pending';
    if (U === 'PAID') return 'Paid';
    if (U === 'CANCELLED') return 'Cancelled';
    if (U === 'ALL') return 'All';
    // เผื่ออนาคตมีสถานะอื่น: คืนค่าเดิมแต่พยายามทำให้ขึ้นต้นตัวใหญ่
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

const checkoutSchema = z.object({
    order_type: z.union([z.literal('ออนไลน์'), z.literal('หน้าร้าน'), z.string()]).optional(),
    customer_details: z.string().optional().nullable(),
    table_id: z.any().optional().nullable(),
});

/* ==================== CHECKOUT ==================== */
exports.checkout = async (req, res, next) => {
    const cartId = req.params.cart_id;

    try {
        const parsed = checkoutSchema.safeParse(req.body || {});
        if (!parsed.success) {
            return res.status(400).json({ message: 'Invalid checkout payload', issues: parsed.error.issues });
        }

        const cols = await resolveOrderCols();
        const orderTypeDb = normalizeOrderType(parsed.data.order_type);
        const customerDetails = parsed.data.customer_details ?? null;
        const tableId = parsed.data.table_id ?? null;

        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            // 1) อ่านตะกร้า
            const [[cartRow]] = await conn.execute(
                'SELECT cart_id, customer_id FROM carts WHERE cart_id = ? LIMIT 1',
                [cartId]
            );
            if (!cartRow) {
                await conn.rollback(); conn.release();
                return res.status(404).json({ message: 'Cart not found' });
            }

            // 2) สรุปยอด
            const [sumRows] = await conn.execute(
                'SELECT COALESCE(SUM(amount * price_each),0) AS subtotal FROM cart_details WHERE cart_id = ?',
                [cartId]
            );
            const subtotal = Number(sumRows[0]?.subtotal || 0);
            const discount = 0;
            const total = subtotal - discount;
            if (total <= 0) {
                await conn.rollback(); conn.release();
                return res.status(400).json({ message: 'Cart is empty or total <= 0' });
            }

            // 3) INSERT Orders
            const fields = [];
            const placeholders = [];
            const params = [];

            fields.push(cols.customer_id); placeholders.push('?'); params.push(cartRow.customer_id);
            fields.push(cols.order_date); placeholders.push('NOW()');
            fields.push(cols.order_type); placeholders.push('?'); params.push(orderTypeDb);
            fields.push(cols.order_status); placeholders.push('?'); params.push('Pending'); // ให้ตรง ENUM
            fields.push(cols.total_price); placeholders.push('?'); params.push(total);

            if (cols.discount) { fields.push(cols.discount); placeholders.push('?'); params.push(discount); }
            if (cols.customer_details) { fields.push(cols.customer_details); placeholders.push('?'); params.push(customerDetails); }
            if (cols.table_id) { fields.push(cols.table_id); placeholders.push('?'); params.push(tableId); }

            const sql = `INSERT INTO \`Orders\` (${fields.join(',')}) VALUES (${placeholders.join(',')})`;
            const [ins] = await conn.execute(sql, params);
            const orderId = ins.insertId;

            // 4) ✅ เคลียร์ตะกร้า (ลบรายการ + รีเซ็ตยอด) ภายใน transaction เดียวกัน
            await conn.execute('DELETE FROM cart_details WHERE cart_id = ?', [cartId]);
            await conn.execute('UPDATE carts SET total_price = 0 WHERE cart_id = ?', [cartId]);

            await conn.commit(); conn.release();

            return res.status(201).json({
                message: 'Checkout created',
                order_id: orderId,
                subtotal,
                discount,
                total
            });
        } catch (err) {
            try { await conn.rollback(); } catch { }
            conn.release();
            return next(err);
        }
    } catch (err) {
        return next(err);
    }
};

/* ==================== MY ORDERS ==================== */
/**
 * GET /api/orders/my?status=All|Pending|Paid|Cancelled
 * ใช้ token -> req.user.sub เป็น customer_id
 */
exports.listMyOrders = async (req, res, next) => {
    try {
        const cols = await resolveOrderCols();

        // ดึง customer_id จาก token (set โดย verifyToken)
        const customerId = String(req.user?.sub || '');
        if (!customerId) return res.status(401).json({ message: 'Unauthorized' });

        // ✅ รองรับทั้ง PENDING/PAID/CANCELLED (ตัวใหญ่) และภาษาไทย
        const wanted = normalizeStatusForDB(req.query.status);

        const wh = [`${cols.customer_id} = ?`];
        const params = [customerId];

        if (wanted !== 'All') {
            wh.push(`${cols.order_status} = ?`);
            params.push(wanted);
        }

        const sql =
            `SELECT
         ${cols.order_id}     AS order_id,
         ${cols.order_date}   AS order_date,
         ${cols.order_type}   AS order_type,
         ${cols.order_status} AS order_status,
         ${cols.total_price}  AS total_price
       FROM Orders
       WHERE ${wh.join(' AND ')}
       ORDER BY ${cols.order_date} DESC, ${cols.order_id} DESC`;

        const [rows] = await pool.execute(sql, params);
        return res.json({ orders: rows || [] });
    } catch (err) {
        return next(err);
    }
};
