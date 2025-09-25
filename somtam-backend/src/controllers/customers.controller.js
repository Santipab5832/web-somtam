// src/controllers/customers.controller.js
const pool = require('../utils/db');
const { z } = require('zod');
const bcrypt = require('bcryptjs');

// ===== Helper: ตรวจชื่อคอลัมน์จริงจาก INFORMATION_SCHEMA แล้วแคช =====
let CUSTOMER_COLS_CACHE = null; // { id, name, email, phone, image, password }
async function resolveCustomerCols() {
  if (CUSTOMER_COLS_CACHE) return CUSTOMER_COLS_CACHE;

  const conn = await pool.getConnection();
  try {
    const [[dbrow]] = await conn.query('SELECT DATABASE() AS db');
    const dbname = dbrow?.db;

    const [cols] = await conn.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'Customers'`,
      [dbname]
    );
    const have = new Set(cols.map(c => c.COLUMN_NAME));

    function pick(candidates) {
      for (const c of candidates) if (have.has(c)) return c;
      return null;
    }

    const mapping = {
      id: pick(['Customer_id', 'customer_id', 'ID', 'Id']),
      name: pick(['Customer_name', 'customer_name', 'Name', 'name']),
      // สำคัญ: รองรับทั้งตระกูล Customer_* และชื่อทั่วไป
      email: pick(['Customer_email', 'Email', 'email', 'E_mail']),
      phone: pick(['Customer_tel', 'Phone', 'phone', 'Tel', 'Telephone']),
      image: pick(['Image_url', 'image_url', 'Image', 'Avatar', 'Profile_image']),
      password: pick(['Customer_password', 'customer_password', 'Password', 'password']),
    };

    if (!mapping.id || !mapping.name) {
      throw new Error('Customers table must have id and name columns (e.g., Customer_id, Customer_name)');
    }

    CUSTOMER_COLS_CACHE = mapping;
    return mapping;
  } finally {
    conn.release();
  }
}

// สุ่มรหัสผ่านชั่วคราว
function genTempPassword(len = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

/* ========== LIST ========== */
exports.listCustomers = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `
      SELECT
        Customer_id    AS id,
        Customer_name  AS name,
        Customer_email AS email,
        Customer_tel   AS tel,
        Image_url      AS image_url
      FROM Customers
      ORDER BY Customer_id ASC
      `
    );

    return res.json(rows.map(r => ({
      id: r.id,
      name: r.name,
      email: r.email || null,
      tel: r.tel || null,
      image_url: r.image_url || null,
    })));
  } catch (err) { next(err); }
};


/* ========== CREATE ========== */
// ✅ เพิ่มรองรับ customer_email และ customer_tel
const createSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email().optional().nullable(),
  tel: z.string().optional().nullable(),
  image_url: z.string().url().max(255).optional().nullable(),
  password: z.string().optional().nullable(),

  // เผื่อ payload เก่า/ชื่ออื่น
  customer_id: z.string().min(1).optional(),
  customer_name: z.string().min(1).optional(),
  customer_password: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  customer_email: z.string().email().optional().nullable(),
  customer_tel: z.string().optional().nullable(),
});

/* ========== CREATE (force explicit columns) ========== */
exports.createCustomer = async (req, res, next) => {
  try {
    // ดึงค่าจากคีย์ที่เป็นไปได้ แล้ว normalize
    const idVal = String(req.body.id ?? req.body.customer_id ?? '').trim();
    const nameVal = String(req.body.name ?? req.body.customer_name ?? '').trim();
    const emailVal = String(req.body.email ?? req.body.customer_email ?? '').trim();
    const telVal = String(req.body.tel ?? req.body.customer_tel ?? req.body.phone ?? '').trim();
    const imgVal = String(req.body.image_url ?? '').trim();

    if (!idVal || !nameVal) {
      return res.status(400).json({ message: 'ต้องระบุ id และ name' });
    }

    let rawPwd = String(req.body.password ?? req.body.customer_password ?? '').trim();
    if (!rawPwd) rawPwd = genTempPassword(8);
    const hash = await bcrypt.hash(rawPwd, 10);

    // ✅ ใส่คอลัมน์ให้ตรงกับ DB ของคุณแบบชัดเจน
    await pool.execute(
      `INSERT INTO Customers
        (Customer_id, Customer_name, Customer_email, Customer_tel, Image_url, Customer_password)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        idVal,
        nameVal,
        emailVal || null,
        telVal || null,
        imgVal || null,
        hash
      ]
    );

    return res.status(201).json({
      message: 'Customer created',
      customer_id: idVal,
      temp_password: rawPwd,
    });
  } catch (err) { next(err); }
};

/* ========== UPDATE (force explicit columns) ========== */
exports.updateCustomer = async (req, res, next) => {
  try {
    const idParam = String(req.params.customer_id ?? req.params.id ?? '').trim();
    if (!idParam) return res.status(400).json({ message: 'missing customer_id in params' });

    // รับค่าจากทุกคีย์ที่เป็นไปได้
    const nameVal = req.body.name ?? req.body.customer_name;
    const emailVal = req.body.email ?? req.body.customer_email;
    const telVal = req.body.tel ?? req.body.customer_tel ?? req.body.phone;
    const imgVal = req.body.image_url;
    const passVal = req.body.password ?? req.body.customer_password;

    const sets = [];
    const params = [];

    if (nameVal !== undefined) { sets.push('Customer_name = ?'); params.push(String(nameVal ?? '').trim() || null); }
    if (emailVal !== undefined) { sets.push('Customer_email = ?'); params.push(String(emailVal ?? '').trim() || null); }
    if (telVal !== undefined) { sets.push('Customer_tel = ?'); params.push(String(telVal ?? '').trim() || null); }
    if (imgVal !== undefined) { sets.push('Image_url = ?'); params.push(String(imgVal ?? '').trim() || null); }

    if (passVal) {
      const hash = await bcrypt.hash(String(passVal), 10);
      sets.push('Customer_password = ?');
      params.push(hash);
    }

    if (sets.length === 0) return res.status(400).json({ message: 'no fields to update' });

    params.push(idParam);

    const [r] = await pool.execute(
      `UPDATE Customers SET ${sets.join(', ')} WHERE Customer_id = ?`,
      params
    );
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Customer not found' });

    return res.json({ message: 'Customer updated' });
  } catch (err) { next(err); }
};

/* ========== DELETE ========== */
exports.deleteCustomer = async (req, res, next) => {
  try {
    const c = await resolveCustomerCols();
    const idParam = (req.params.customer_id || req.params.id || '').trim();
    if (!idParam) return res.status(400).json({ message: 'missing customer_id in params' });

    const [r] = await pool.execute(
      `DELETE FROM Customers WHERE ${c.id} = ?`,
      [idParam]
    );
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Customer not found' });
    res.json({ message: 'Customer deleted' });
  } catch (err) { next(err); }
};
