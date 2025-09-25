// src/controllers/auth.controller.js
const pool = require('../utils/db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

/** helper: normalize role (EMPLOYEE => STAFF) */
function normalizeRole(r) {
  const v = String(r || '').toUpperCase();
  return v === 'EMPLOYEE' ? 'STAFF' : v;
}

/** แมปคอลัมน์ Customers (ใช้กับ /auth/register และ /auth/login ปกติ) */
const COLUMNS = {
  id: 'Customer_id',
  name: 'Customer_name',
  email: 'Customer_email',
  tel: 'Customer_tel',
  password: 'Customer_password',
  avatar: 'Image_url',
};
const col = (k) => '`' + COLUMNS[k] + '`';

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });
}

/** gen id ลูกค้าแบบ Cus01..Cus99 */
async function genCustomerId(conn) {
  for (let i = 1; i <= 200; i++) {
    const id = `Cus${String(i).padStart(2, '0')}`;
    const [rows] = await conn.execute(
      `SELECT 1 FROM Customers WHERE ${col('id')} = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) return id;
  }
  return `Cus${Date.now().toString().slice(-3)}`;
}

/** กัน email/โทรศัพท์ซ้ำ */
async function isDuplicate(conn, email, tel) {
  const wh = [];
  const vals = [];
  if (email) { wh.push(`${col('email')} = ?`); vals.push(email); }
  if (tel) { wh.push(`${col('tel')}   = ?`); vals.push(tel); }
  if (!wh.length) return false;
  const [rows] = await conn.execute(
    `SELECT 1 FROM Customers WHERE ${wh.join(' OR ')} LIMIT 1`,
    vals
  );
  return rows.length > 0;
}

/** POST /api/auth/register (ลูกค้า) */
exports.register = async (req, res, next) => {
  try {
    const { name, email, telephone, password, avatar_url = null } = req.body || {};
    if (!name || !password) return res.status(400).json({ message: 'name และ password จำเป็น' });
    if (!email && !telephone) return res.status(400).json({ message: 'ต้องกรอก email หรือ telephone อย่างน้อยหนึ่งอย่าง' });

    const conn = await pool.getConnection();
    try {
      if (await isDuplicate(conn, email, telephone)) {
        return res.status(409).json({ message: 'อีเมลหรือเบอร์โทรซ้ำ' });
      }
      const newId = await genCustomerId(conn);
      const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 10);
      const hash = await bcrypt.hash(password, saltRounds);

      const sql =
        `INSERT INTO Customers (${[col('id'), col('name'), col('email'), col('tel'), col('password'), col('avatar')].join(', ')})
         VALUES (?, ?, ?, ?, ?, ?)`;
      await conn.execute(sql, [newId, name, email || null, telephone || null, hash, avatar_url || null]);

      const token = signToken({ sub: String(newId), name, role: 'CUSTOMER' });
      return res.status(201).json({
        message: 'registered',
        token,
        user: { customer_id: newId, name, email: email || null, telephone: telephone || null, role: 'CUSTOMER', avatar_url: avatar_url || null }
      });
    } finally { conn.release(); }
  } catch (err) { return next(err); }
};

/** POST /api/auth/login (ลูกค้า) */
exports.login = async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ message: 'username และ password จำเป็น' });

    const where = `(${col('email')} = ? OR ${col('tel')} = ?)`;
    const sel =
      `SELECT ${[
        col('id') + ' AS id',
        col('name') + ' AS name',
        col('email') + ' AS email',
        col('tel') + ' AS tel',
        col('password') + ' AS pwd',
        col('avatar') + ' AS avatar_url'
      ].join(', ')}
       FROM Customers
       WHERE ${where}
       LIMIT 1`;

    const [rows] = await pool.execute(sel, [username, username]);
    if (!rows.length) return res.status(401).json({ message: 'ไม่พบผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });

    const u = rows[0];
    const ok = await verifyPasswordPlainOrHash(password, u.pwd || '');
    if (!ok) return res.status(401).json({ message: 'ไม่พบผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });

    const token = signToken({ sub: String(u.id), name: u.name, role: 'CUSTOMER' });
    return res.json({ token, user: { customer_id: u.id, name: u.name, email: u.email, telephone: u.tel, role: 'CUSTOMER', avatar_url: u.avatar_url } });
  } catch (err) { return next(err); }
};

/** ตรวจรหัสผ่าน: รองรับ bcrypt หรือ plaintext และ trim ทั้งคู่ */
async function verifyPasswordPlainOrHash(input, stored) {
  const a = String(input ?? '').trim();
  const b = String(stored ?? '').trim();
  if (!b) return false;
  if (b.startsWith('$2')) {
    try { return await bcrypt.compare(a, b); } catch { return false; }
  }
  return a === b;
}

/** POST /api/auth/login-any (email หรือ เบอร์ + password) */
exports.loginAny = async (req, res, next) => {
  try {
    const rawLogin = (req.body?.login ?? '').toString().trim();
    const password = (req.body?.password ?? '').toString();
    if (!rawLogin || !password) return res.status(400).json({ message: 'ต้องระบุอีเมล/เบอร์ และรหัสผ่าน' });

    const isEmail = rawLogin.includes('@');
    const loginEmail = isEmail ? rawLogin.toLowerCase() : null;
    const loginTel = isEmail ? null : rawLogin.replace(/\D/g, ''); // เฉพาะกรณีกรอกเป็นเบอร์

    // ---------- 1) หาใน employees ก่อน ----------
    let empRows = [];
    if (isEmail) {
      [empRows] = await pool.execute(
        `SELECT employee_id AS id, employee_name AS name, employee_email AS email, employee_password AS pwd, employee_role AS role
         FROM employees
         WHERE employee_email IS NOT NULL AND LOWER(employee_email) = ?
         LIMIT 1`,
        [loginEmail]
      );
    } else if (loginTel && loginTel.length >= 6) {
      [empRows] = await pool.execute(
        `SELECT employee_id AS id, employee_name AS name, employee_email AS email, employee_password AS pwd, employee_role AS role
         FROM employees
         WHERE employee_tel IS NOT NULL
           AND REPLACE(REPLACE(REPLACE(employee_tel,'-',''),' ',''),'.','') = ?
         LIMIT 1`,
        [loginTel]
      );
    }

    if (empRows.length) {
      const emp = empRows[0];
      const ok = await verifyPasswordPlainOrHash(password, emp.pwd);
      if (!ok) return res.status(401).json({ message: 'ไม่พบผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      const role = normalizeRole(emp.role || 'STAFF');
      const token = signToken({ sub: emp.id, name: emp.name, role });
      return res.json({ message: 'Login success', token, user: { id: emp.id, name: emp.name, email: emp.email, role } });
    }

    // ---------- 2) ถ้าไม่ใช่พนักงาน → หาใน customers ----------
    let cusRows = [];
    if (isEmail) {
      [cusRows] = await pool.execute(
        `SELECT customer_id AS id, customer_name AS name, customer_email AS email, customer_password AS pwd
         FROM customers
         WHERE customer_email IS NOT NULL AND LOWER(customer_email) = ?
         LIMIT 1`,
        [loginEmail]
      );
    } else if (loginTel && loginTel.length >= 6) {
      [cusRows] = await pool.execute(
        `SELECT customer_id AS id, customer_name AS name, customer_email AS email, customer_password AS pwd
         FROM customers
         WHERE customer_tel IS NOT NULL
           AND REPLACE(REPLACE(REPLACE(customer_tel,'-',''),' ',''),'.','') = ?
         LIMIT 1`,
        [loginTel]
      );
    } else {
      return res.status(400).json({ message: 'รูปแบบการล็อกอินไม่ถูกต้อง' });
    }

    if (!cusRows.length) return res.status(401).json({ message: 'ไม่พบผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });

    const cus = cusRows[0];
    const ok = await verifyPasswordPlainOrHash(password, cus.pwd);
    if (!ok) return res.status(401).json({ message: 'ไม่พบผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });

    const token = signToken({ sub: cus.id, name: cus.name, role: 'CUSTOMER' });
    return res.json({ message: 'Login success', token, user: { id: cus.id, name: cus.name, email: cus.email, role: 'CUSTOMER' } });
  } catch (err) {
    console.error('login-any error:', err);
    return next(err);
  }
};
