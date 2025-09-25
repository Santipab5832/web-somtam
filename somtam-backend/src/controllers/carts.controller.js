// src/controllers/carts.controller.js
const pool = require('../utils/db');
const { z } = require('zod');

// ===== Validators =====
const createCartSchema = z.object({
  cart_id: z.string().min(2).max(10),
  customer_id: z.string().min(1)
});

const addItemSchema = z.object({
  product_id: z.string().min(1),
  amount: z.number().int().min(1).default(1),
  price_each: z.number().nonnegative().optional(),
});

// ===== Helpers =====
async function genCartDetailId(conn) {
  while (true) {
    const n = Math.floor(Math.random() * 1000); // 0..999
    const id = `CD${String(n).padStart(3, '0')}`; // CD000..CD999
    const [rows] = await conn.execute(
      'SELECT 1 FROM cart_details WHERE cart_detail_id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) return id;
  }
}

// ===== Controllers =====

/**
 * POST /api/carts
 * body: { cart_id, customer_id }
 * - สร้างตะกร้าใหม่ (cart_date=NOW, total_price=0)
 * - ถ้ามีอยู่แล้ว คืน 200 พร้อมข้อมูลเดิม
 */
async function createCart(req, res, next) {
  try {
    const parsed = createCartSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid cart payload', issues: parsed.error.issues });
    }
    const { cart_id, customer_id } = parsed.data;

    // ตรวจว่ามีอยู่แล้ว?
    const [exists] = await pool.execute(
      'SELECT cart_id, customer_id, cart_date, total_price FROM carts WHERE cart_id = ? LIMIT 1',
      [cart_id]
    );
    if (exists.length > 0) {
      return res.status(200).json({ message: 'Cart exists', cart_id, cart: exists[0] });
    }

    // สร้างใหม่
    await pool.execute(
      'INSERT INTO carts (cart_id, customer_id, cart_date, total_price) VALUES (?, ?, NOW(), 0)',
      [cart_id, customer_id]
    );

    return res.status(201).json({
      message: 'Cart created',
      cart_id,
      cart: { cart_id, customer_id, cart_date: new Date(), total_price: 0 }
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/carts/:cart_id/items
 * body: { product_id, amount, price_each? }
 */
async function addCartItem(req, res, next) {
  const cartId = req.params.cart_id;
  try {
    const parsed = addItemSchema.safeParse({
      product_id: req.body.product_id,
      amount: Number(req.body.amount ?? 1),
      price_each: req.body.price_each !== undefined ? Number(req.body.price_each) : undefined,
    });
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid payload', issues: parsed.error.issues });
    }
    const { product_id, amount, price_each } = parsed.data;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 1) ตรวจ cart
      const [carts] = await conn.execute(
        'SELECT cart_id FROM carts WHERE cart_id = ? LIMIT 1',
        [cartId]
      );
      if (carts.length === 0) {
        await conn.rollback(); conn.release();
        return res.status(404).json({ message: 'Cart not found' });
      }

      // 2) ราคา (ถ้าไม่ได้ส่งมา)
      let unitPrice = price_each;
      if (unitPrice === undefined) {
        const [prows] = await conn.execute(
          'SELECT price FROM products WHERE product_id = ? LIMIT 1',
          [product_id]
        );
        if (prows.length === 0) {
          await conn.rollback(); conn.release();
          return res.status(404).json({ message: 'Product not found' });
        }
        unitPrice = Number(prows[0].price);
      }

      // 3) มีรายการเดิมไหม
      const [exists] = await conn.execute(
        'SELECT cart_detail_id, amount FROM cart_details WHERE cart_id = ? AND product_id = ? LIMIT 1',
        [cartId, product_id]
      );

      let detailId;
      if (exists.length > 0) {
        detailId = exists[0].cart_detail_id;
        await conn.execute(
          'UPDATE cart_details SET amount = amount + ?, price_each = ? WHERE cart_detail_id = ?',
          [amount, unitPrice, detailId]
        );
      } else {
        detailId = await genCartDetailId(conn);
        await conn.execute(
          'INSERT INTO cart_details (cart_detail_id, cart_id, product_id, amount, price_each) VALUES (?, ?, ?, ?, ?)',
          [detailId, cartId, product_id, amount, unitPrice]
        );
      }

      // 4) อัปเดตรวมเงินใน carts
      const [sumRows] = await conn.execute(
        'SELECT COALESCE(SUM(amount * price_each),0) AS total FROM cart_details WHERE cart_id = ?',
        [cartId]
      );
      const total = Number(sumRows[0].total || 0);
      await conn.execute('UPDATE carts SET total_price = ? WHERE cart_id = ?', [total, cartId]);

      await conn.commit();
      conn.release();

      return res.status(201).json({
        message: 'Item added',
        cart_id: cartId,
        item: { cart_detail_id: detailId, product_id, amount, price_each: unitPrice },
        total_price: total,
      });
    } catch (txErr) {
      try { await pool.getConnection().then(c => c.rollback().then(() => c.release()).catch(() => { })); } catch { }
      return next(txErr);
    }
  } catch (err) {
    return next(err);
  }
}

/** GET /api/carts/:cart_id */
async function getCartById(req, res, next) {
  const cartId = req.params.cart_id;
  try {
    // ดึงหัวตะกร้า
    const [cartRows] = await pool.execute(
      `SELECT cart_id, customer_id, cart_date, total_price
       FROM carts
       WHERE cart_id = ?
       LIMIT 1`,
      [cartId]
    );
    if (cartRows.length === 0) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    // ดึงรายการ + ชื่อสินค้า + รวมต่อบรรทัด
    const [items] = await pool.execute(
      `SELECT
          cd.cart_detail_id,
          cd.product_id,
          p.Product_name AS product_name,
          cd.amount,
          cd.price_each,
          (cd.amount * cd.price_each) AS line_total
        FROM cart_details cd
        JOIN products p ON p.Product_id = cd.product_id
        WHERE cd.cart_id = ?
        ORDER BY cd.cart_detail_id`,
      [cartId]
    );

    return res.status(200).json({
      cart_id: cartId,
      ...cartRows[0],
      items,
      total_items: items.reduce((sum, it) => sum + Number(it.amount || 0), 0),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/carts/by-customer/:customer_id
 * - กู้ตะกร้าล่าสุดของลูกค้าที่มีรายการ (ถ้าไม่มี ให้ล่าสุดของลูกค้า)
 */
async function getCartByCustomer(req, res, next) {
  try {
    const customerId = String(req.params.customer_id || '').trim();
    if (!customerId) return res.status(400).json({ message: 'missing customer_id' });

    const conn = await pool.getConnection();
    try {
      // หา cart ที่มีรายการล่าสุดก่อน
      let [rows] = await conn.execute(
        `SELECT c.cart_id
           FROM carts c
           JOIN cart_details d ON d.cart_id = c.cart_id
          WHERE c.customer_id = ?
          GROUP BY c.cart_id
          ORDER BY MAX(d.cart_detail_id) DESC
          LIMIT 1`,
        [customerId]
      );

      // ถ้าไม่เจอ ให้เอา cart ล่าสุดของลูกค้า
      if (rows.length === 0) {
        [rows] = await conn.execute(
          `SELECT c.cart_id
             FROM carts c
            WHERE c.customer_id = ?
            ORDER BY c.cart_date DESC, c.cart_id DESC
            LIMIT 1`,
          [customerId]
        );
      }

      if (rows.length === 0) {
        conn.release();
        return res.json(null);
      }

      const cartId = rows[0].cart_id;

      const [[cart]] = await conn.execute(
        `SELECT cart_id, customer_id, cart_date, total_price
           FROM carts WHERE cart_id = ? LIMIT 1`,
        [cartId]
      );
      const [items] = await conn.execute(
        `SELECT
            cd.cart_detail_id,
            cd.product_id,
            p.Product_name AS product_name,
            cd.amount,
            cd.price_each,
            (cd.amount * cd.price_each) AS line_total
          FROM cart_details cd
          JOIN products p ON p.Product_id = cd.product_id
         WHERE cd.cart_id = ?
         ORDER BY cd.cart_detail_id`,
        [cartId]
      );

      conn.release();
      return res.json({
        cart_id: cart.cart_id,
        customer_id: cart.customer_id,
        cart_date: cart.cart_date,
        total_price: cart.total_price,
        items,
        total_items: items.reduce((sum, it) => sum + Number(it.amount || 0), 0),
      });
    } catch (err) {
      try { conn.release(); } catch { }
      return next(err);
    }
  } catch (err) {
    return next(err);
  }
}

// (exports)
module.exports = {
  createCart,
  addCartItem,
  getCartById,
  getCartByCustomer,
};
