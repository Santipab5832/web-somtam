// src/controllers/employees.controller.js
const pool = require('../utils/db');
const { z } = require('zod');
const bcrypt = require('bcryptjs');

/* -------------------------- utils -------------------------- */

// แปลง body ให้รองรับสองรูปแบบ (old/new)
function normalizeCreate(body) {
  const b = body || {};
  return {
    employee_id: b.employee_id ?? b.id,
    employee_name: b.employee_name ?? b.name,
    employee_tel: b.employee_tel ?? b.tel ?? '',
    employee_email: b.employee_email ?? b.email,
    employee_password: b.employee_password ?? b.password,
    hire_date: b.hire_date ?? null,
    image_url: b.image_url ?? null,
    employee_role: b.employee_role ?? b.role ?? 'STAFF',
  };
}

// map row DB -> ทั้งสองแบบ (เราเลือกส่งแบบใหม่ให้ FE)
function mapRowForFE(r) {
  return {
    id: r.Employee_id,
    name: r.Employee_name,
    role: r.Employee_role,
    email: r.Employee_email,
    tel: r.Employee_tel,
    image_url: r.Image_url,
    hire_date: r.Hire_date,
  };
}

/* -------------------------- schemas -------------------------- */

const createEmployeeSchema = z.object({
  employee_id: z.string().min(1).max(20),
  employee_name: z.string().min(1).max(50),
  employee_tel: z.string().max(20).optional().default(''),
  employee_email: z.string().email().max(50),
  employee_password: z.string().min(4).max(100),
  hire_date: z.string().optional().nullable(),
  image_url: z.preprocess(
    v => (v === '' ? null : v),
    z.string().url().max(255).nullable().optional()
  ),
  employee_role: z.enum(['OWNER', 'STAFF']).default('STAFF'),
});

const updateEmployeeSchema = z.object({
  employee_name: z.string().max(50).optional(),
  employee_tel: z.string().max(20).optional(),
  employee_email: z.string().email().max(50).optional(),
  employee_password: z.string().min(4).max(100).optional(),
  hire_date: z.string().optional().nullable(),
  image_url: z.preprocess(
    v => (v === '' ? null : v),
    z.string().url().max(255).nullable().optional()
  ).optional(),
  employee_role: z.enum(['OWNER', 'STAFF']).optional(),
}).refine(obj => Object.keys(obj).length > 0, { message: 'No fields to update' });

/* -------------------------- controllers (ใหม่) -------------------------- */

// GET /api/employees   (OWNER)
exports.listEmployees = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT 
         Employee_id    AS employee_id,
         Employee_name  AS employee_name,
         Employee_email AS employee_email,
         Employee_tel   AS employee_tel,
         Employee_role  AS employee_role,
         Hire_date      AS hire_date,
         Image_url      AS image_url
       FROM Employees
       ORDER BY Employee_id`
    );
    return res.status(200).json(rows);
  } catch (err) { return next(err); }
};

// POST /api/employees   (OWNER)
exports.createEmployee = async (req, res, next) => {
  try {
    const data = normalizeCreate(req.body);
    const parsed = createEmployeeSchema.safeParse(data);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid payload', issues: parsed.error.issues });
    }
    const p = parsed.data;

    const passwordHash = await bcrypt.hash(p.employee_password, 10);

    const sql = `
      INSERT INTO \`Employees\`
        (\`Employee_id\`, \`Employee_name\`, \`Employee_tel\`, \`Employee_email\`,
         \`Employee_password\`, \`Hire_date\`, \`Image_url\`, \`Employee_role\`)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await pool.execute(sql, [
      p.employee_id, p.employee_name, p.employee_tel, p.employee_email,
      passwordHash, p.hire_date || null, p.image_url || null, p.employee_role,
    ]);

    return res.status(201).json({ message: 'Employee created' });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Employee_id or email already exists' });
    }
    return next(err);
  }
};

// PUT /api/employees/:employee_id   (OWNER)
exports.updateEmployee = async (req, res, next) => {
  const id = req.params.employee_id || req.params.id;
  if (!id) return res.status(400).json({ message: 'employee_id is required' });

  const updateSchema = z.object({
    employee_name: z.string().max(50).optional(),
    employee_tel: z.string().max(20).optional(),
    employee_email: z.string().email().max(50).optional(),
    employee_password: z.string().min(4).max(100).optional(),
    hire_date: z.string().nullable().optional(),
    image_url: z.preprocess(v => (v === '' ? null : v),
      z.string().url().max(255).nullable().optional()
    ).optional(),
    employee_role: z.enum(['OWNER', 'STAFF']).optional(),
  }).refine(obj => Object.keys(obj).length > 0, { message: 'No fields to update' });

  try {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid payload', issues: parsed.error.issues });
    }
    const f = parsed.data;

    const sets = [];
    const params = [];
    if (f.employee_name !== undefined) { sets.push('`Employee_name`=?'); params.push(f.employee_name); }
    if (f.employee_tel !== undefined) { sets.push('`Employee_tel`=?'); params.push(f.employee_tel); }
    if (f.employee_email !== undefined) { sets.push('`Employee_email`=?'); params.push(f.employee_email); }
    if (f.hire_date !== undefined) { sets.push('`Hire_date`=?'); params.push(f.hire_date || null); }
    if (f.image_url !== undefined) { sets.push('`Image_url`=?'); params.push(f.image_url); }
    if (f.employee_role !== undefined) { sets.push('`Employee_role`=?'); params.push(f.employee_role); }

    if (f.employee_password !== undefined) {
      const hash = await bcrypt.hash(f.employee_password, 10);
      sets.push('`Employee_password`=?'); params.push(hash);
    }

    const sql = `UPDATE \`Employees\` SET ${sets.join(', ')} WHERE \`Employee_id\`=?`;
    params.push(id);

    const [r] = await pool.execute(sql, params);
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Employee not found' });
    return res.json({ message: 'Employee updated' });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email already exists' });
    }
    return next(err);
  }
};

// DELETE /api/employees/:employee_id   (OWNER)
exports.deleteEmployee = async (req, res, next) => {
  const id = req.params.employee_id || req.params.id;
  if (!id) return res.status(400).json({ message: 'employee_id is required' });

  try {
    const [r] = await pool.execute('DELETE FROM `Employees` WHERE `Employee_id`=?', [id]);
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Employee not found' });
    return res.json({ message: 'Employee deleted' });
  } catch (err) { return next(err); }
};
