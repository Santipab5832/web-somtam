// src/controllers/products.controller.js
const pool = require('../utils/db');
const { z } = require('zod');

// สคีมาสำหรับตรวจข้อมูลที่เข้ามา
const productSchema = z.object({
  product_id: z.string().min(1).max(5),              // S01 เป็นต้น
  product_name: z.string().min(1).max(50),
  price: z.number().nonnegative(),                   // decimal(10,2)
  description: z.string().max(50).optional().nullable(),
  category: z.string().max(20).optional().nullable(),
  image_url: z.string().url().max(255).optional().nullable(),
  available_product: z.boolean().optional().default(true), // true/false
});


// --- Update Product ---
exports.createProduct = async (req, res, next) => {
  try {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: 'Invalid product payload',
        issues: parsed.error.issues,
      });
    }
    const {
      product_id,
      product_name,
      price,
      description = null,
      category = null,
      image_url = null,
      available_product = true,
    } = parsed.data;

    const sql = `
      INSERT INTO \`Products\`
        (Product_id, Product_name, Price, Description, Category, Image_url, Available_product)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      product_id,
      product_name,
      price,
      description,
      category,
      image_url,
      available_product ? 1 : 0, // ถ้า column เป็น T/F แบบ boolean ใช้ 1/0
    ];

    const [result] = await pool.execute(sql, params);
    return res.status(201).json({
      message: 'Product created',
      product: {
        product_id,
        product_name,
        price,
        description,
        category,
        image_url,
        available_product,
      },
      insertId: result.insertId ?? null,
    });
  } catch (err) {
    // handle duplicate PK (ER_DUP_ENTRY) หรือ error อื่นๆ
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Product_id already exists' });
    }
    return next(err);
  }
};

exports.getAllProducts = async (req, res, next) => {
  try {
    const sql = 'SELECT * FROM `Products`';
    const [rows] = await pool.query(sql);
    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
};

// --- Update Product ---
exports.updateProduct = async (req, res, next) => {
  try {
    const { product_id } = req.params;

    // อนุญาตให้แก้ไขเฉพาะฟิลด์เหล่านี้ (ไม่ให้แก้ PK)
    const { z } = require('zod');
    const updateSchema = z.object({
      product_name: z.string().min(1).max(50).optional(),
      price: z.number().nonnegative().optional(),
      description: z.string().max(50).nullable().optional(),
      category: z.string().max(20).nullable().optional(),
      image_url: z.string().url().max(255).nullable().optional(),
      available_product: z.boolean().optional(),
    }).refine(obj => Object.keys(obj).length > 0, {
      message: 'No updatable fields provided',
    });

    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid payload', issues: parsed.error.issues });
    }

    const fields = parsed.data;
    const sets = [];
    const params = [];

    if (fields.product_name !== undefined) { sets.push('`Product_name` = ?'); params.push(fields.product_name); }
    if (fields.price !== undefined) { sets.push('`Price` = ?'); params.push(fields.price); }
    if (fields.description !== undefined) { sets.push('`Description` = ?'); params.push(fields.description); }
    if (fields.category !== undefined) { sets.push('`Category` = ?'); params.push(fields.category); }
    if (fields.image_url !== undefined) { sets.push('`Image_url` = ?'); params.push(fields.image_url); }
    if (fields.available_product !== undefined) {
      sets.push('`Available_product` = ?'); params.push(fields.available_product ? 1 : 0);
    }

    const sql = `UPDATE \`Products\` SET ${sets.join(', ')} WHERE \`Product_id\` = ?`;
    params.push(product_id);

    const [result] = await pool.execute(sql, params);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    return res.status(200).json({ message: 'Product updated' });
  } catch (err) {
    return next(err);
  }
};

exports.deleteProduct = async (req, res, next) => {
  const { product_id } = req.params;
  try {
    // พยายามลบจริงก่อน
    const [r] = await pool.execute(
      'DELETE FROM `Products` WHERE `Product_id` = ?',
      [product_id]
    );
    if (r.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    // ลบสำเร็จจริง
    return res.status(204).end();
  } catch (err) {
    // ถ้าติด FK (เช่นมีใน cart_details / order_details) -> งดขายแทน
    const msg = String(err.sqlMessage || err.message || '');
    const isFK =
      err?.errno === 1451 ||
      err?.code === 'ER_ROW_IS_REFERENCED_2' ||
      /foreign key/i.test(msg);

    if (isFK) {
      try {
        // ✅ ใช้คอลัมน์ที่ถูกต้องตามสคีมา: Available_product
        const [u] = await pool.execute(
          'UPDATE `Products` SET `Available_product` = 0 WHERE `Product_id` = ?',
          [product_id]
        );
        if (u.affectedRows === 0) {
          return res.status(404).json({ message: 'Product not found' });
        }
        return res.status(200).json({
          message: 'สินค้าถูกงดขายแทนการลบ เพราะมีการอ้างอิงอยู่',
          softDeleted: true
        });
      } catch (e2) {
        return next(e2);
      }
    }

    return next(err);
  }
};



// src/controllers/promotions.controller.js

exports.list = async (req, res, next) => {
  try {
    const active = req.query.active === '1' || req.query.active === 'true';
    let sql = `
      SELECT
        Promotion_id   AS promotion_id,
        Promotion_name AS promotion_name,
        Description    AS description,
        Type           AS type,
        Min_amount     AS min_amount,
        Discount_percent AS discount_percent,
        Discount_amount  AS discount_amount,
        Combo_items    AS combo_items,
        Combo_price    AS combo_price,
        Start_date     AS start_date,
        End_date       AS end_date,
        Is_active      AS is_active
      FROM Promotions
    `;
    if (active) {
      sql += ` WHERE Is_active = 1 AND CURDATE() BETWEEN Start_date AND End_date `;
    }
    sql += ` ORDER BY Start_date DESC, Promotion_id ASC `;
    const [rows] = await pool.query(sql);

    // แปลง combo_items -> array (ถ้าเป็นสตริง JSON)
    const mapped = rows.map(r => ({
      ...r,
      combo_items: r.combo_items
        ? (typeof r.combo_items === 'string'
          ? (() => { try { return JSON.parse(r.combo_items); } catch { return []; } })()
          : r.combo_items)
        : null
    }));

    return res.json(mapped);
  } catch (err) { next(err); }
};

// ✅ alias ของ list?active=1
exports.active = async (req, res, next) => {
  req.query.active = '1';
  return exports.list(req, res, next);
};

