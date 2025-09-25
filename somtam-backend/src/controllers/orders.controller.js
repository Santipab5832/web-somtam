// src/controllers/orders.controller.js
const pool = require('../utils/db');
const { z } = require('zod');

/* -------------------- สร้างเลข detail_id แบบเดิม -------------------- */
async function genOrderDetailId(conn) {
  while (true) {
    const n = Math.floor(Math.random() * 1000); // 0..999
    const id = `D${String(n).padStart(3, '0')}`; // D000..D999
    const [rows] = await conn.execute(
      'SELECT 1 FROM Order_Details WHERE Detail_id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) return id;
  }
}

/* -------------------- ฟังก์ชันของเดิม: createOrder -------------------- */
exports.createOrder = async (req, res, next) => {
  const {
    cart_id,
    customer_id,
    order_type = 'ONLINE',
    table_id = null,
    customer_details = '',
    employee_id = null,
  } = req.body || {};

  if (!cart_id || !customer_id) {
    return res.status(400).json({ message: 'cart_id และ customer_id จำเป็น' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[cart]] = await conn.query(
      'SELECT * FROM carts WHERE cart_id = ? LIMIT 1',
      [cart_id]
    );
    if (!cart) {
      await conn.rollback();
      return res.status(404).json({ message: 'Cart ไม่พบ' });
    }
    if (customer_id && String(cart.customer_id) !== String(customer_id)) {
      await conn.rollback();
      return res.status(403).json({ message: 'Cart นี้ไม่ใช่ของลูกค้าคนนี้' });
    }

    const [items] = await conn.query(
      `SELECT cd.cart_detail_id, cd.product_id, cd.amount, cd.price_each
       FROM cart_details cd
       WHERE cd.cart_id = ?`,
      [cart_id]
    );
    if (items.length === 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Cart ว่าง ไม่สามารถสร้างออเดอร์ได้' });
    }

    const total = items.reduce((s, it) => s + Number(it.amount) * Number(it.price_each), 0);

    const [ins] = await conn.query(
      `INSERT INTO Orders
       (Customer_id, Order_date, Total_price, Order_status, Order_type, Table_id,
        Customer_details, Employee_id, Cart_id)
       VALUES (?, NOW(), ?, 'C', ?, ?, ?, ?, ?)`,
      [customer_id, total, order_type, table_id, customer_details, employee_id, cart_id]
    );
    const order_id = ins.insertId;

    const detailRows = [];
    for (const it of items) {
      const detailId = await genOrderDetailId(conn);
      detailRows.push([
        detailId,
        order_id,
        it.product_id,
        it.amount,
        it.price_each,
        null, // Promotion_id
      ]);
    }

    await conn.query(
      `INSERT INTO Order_Details
       (Detail_id, Order_id, Product_id, Amount, Price_each, Promotion_id)
       VALUES ?`,
      [detailRows]
    );

    // (MVP เดิมไม่ได้ล้าง cart) — คงไว้ตามของเดิม
    await conn.commit();
    return res.status(201).json({
      message: 'Order created',
      order_id,
      total,
      items: items.map(it => ({
        product_id: it.product_id,
        amount: it.amount,
        price_each: it.price_each,
        line_total: Number(it.amount) * Number(it.price_each),
      })),
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
};

/* -------------------- ของเดิม: listByCustomer / getById / updateStatus -------------------- */
exports.listByCustomer = async (req, res, next) => {
  const { customer_id } = req.params;
  try {
    const [rows] = await pool.query(
      `SELECT Order_id, Customer_id, Order_date, Total_price, Order_status, Order_type
       FROM Orders
       WHERE Customer_id = ?
       ORDER BY Order_date DESC, Order_id DESC`,
      [customer_id]
    );
    return res.json(rows);
  } catch (err) { return next(err); }
};

exports.getById = async (req, res, next) => {
  const { order_id } = req.params;
  try {
    const [[header]] = await pool.query(
      `SELECT Order_id, Customer_id, Order_date, Total_price, Order_status, Order_type,
              Table_id, Customer_details, Employee_id, Cart_id
       FROM Orders WHERE Order_id = ?`,
      [order_id]
    );
    if (!header) return res.status(404).json({ message: 'Order not found' });

    const [details] = await pool.query(
      `SELECT d.Detail_id, d.Product_id, d.Amount, d.Price_each, d.Promotion_id,
              (d.Amount * d.Price_each) AS line_total
       FROM Order_Details d
       WHERE d.Order_id = ?`,
      [order_id]
    );
    return res.json({ order: header, items: details });
  } catch (err) { return next(err); }
};

// แทนที่ทั้งหมดของ exports.updateStatus เดิม
exports.updateStatus = async (req, res, next) => {
  const { order_id } = req.params;
  const raw = String((req.body || {}).status || '').trim();

  // map สถานะให้เป็นคำเต็มตามมาตรฐานระบบ
  const up = raw.toUpperCase();
  let newStatus = null;
  if (['P', 'PENDING'].includes(up)) newStatus = 'Pending';
  else if (['F', 'PAID', 'D', 'PAY'].includes(up)) newStatus = 'Paid';
  else if (['C', 'X', 'CANCELLED', 'CANCELED'].includes(up)) newStatus = 'Cancelled';

  if (!newStatus) {
    return res.status(400).json({ message: "status ต้องเป็น 'Pending' | 'Paid' | 'Cancelled' (รองรับ P/F/C/X ด้วย)" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // ล็อกออเดอร์ไว้ก่อน (กัน race)
    const [[hdr]] = await conn.query(
      `SELECT Order_id AS order_id, Total_price AS total_price
       FROM Orders
       WHERE Order_id = ? FOR UPDATE`,
      [order_id]
    );
    if (!hdr) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found' });
    }

    // ถ้าเป็น "Paid" และยังไม่มี payments → แทรกให้อัตโนมัติ
    if (newStatus === 'Paid') {
      const [[cnt]] = await conn.query(
        'SELECT COUNT(*) AS c FROM payments WHERE order_id = ?',
        [order_id]
      );
      if ((cnt?.c || 0) === 0) {
        // พยายามแทรกค่าตามสคีมาจริงของคุณ (มี Payment_date และ confirmed_by แล้ว)
        await conn.query(
          `INSERT INTO payments (order_id, price_amount, payment_method, confirmed_by, Payment_date)
           VALUES (?, ?, 'Cash', ?, NOW())`,
          [
            Number(order_id),
            Number(hdr.total_price || 0),
            String(req.user?.sub || '') || null, // employee_id = VARCHAR(5) เช่น 'Emp00'
          ]
        );
      }
    }

    // อัปเดตสถานะใน Orders
    await conn.query(
      'UPDATE Orders SET Order_status = ? WHERE Order_id = ?',
      [newStatus, order_id]
    );

    await conn.commit();
    return res.json({ message: 'Status updated', status: newStatus });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
};


function pickBestPromotion(subtotal, items, promos) {
  let best = { discount: 0, promo: null };

  const qtyByProduct = {};
  const priceByProduct = {};
  for (const it of items) {
    const pid = String(it.product_id);
    qtyByProduct[pid] = (qtyByProduct[pid] || 0) + Number(it.amount || 0);
    priceByProduct[pid] = Number(it.price_each || 0);
  }

  for (const p of promos) {
    const type = (p.type || '').toUpperCase();
    if (type === 'DISPLAY') continue;

    if (type === 'PERCENT') {
      const need = Number(p.min_amount || 0);
      const percent = Number(p.discount_percent || 0);
      if (subtotal >= need && percent > 0) {
        const disc = +(subtotal * (percent / 100)).toFixed(2);
        if (disc > best.discount) best = { discount: disc, promo: p };
      }
    }

    if (type === 'FIXED') {
      const need = Number(p.min_amount || 0);
      const amount = Number(p.discount_amount || 0);
      if (subtotal >= need && amount > 0) {
        const disc = Math.min(amount, subtotal);
        if (disc > best.discount) best = { discount: disc, promo: p };
      }
    }

    if (type === 'COMBO') {
      const arr = Array.isArray(p.combo_items) ? p.combo_items.map(String) : [];
      const comboPrice = Number(p.combo_price || 0);
      if (arr.length >= 2 && comboPrice > 0) {
        let maxSets = Infinity;
        let unitSum = 0;
        for (const pid of arr) {
          const have = qtyByProduct[pid] || 0;
          const price = priceByProduct[pid] || 0;
          if (have <= 0) { maxSets = 0; break; }
          maxSets = Math.min(maxSets, have);
          unitSum += price;
        }
        if (maxSets > 0 && unitSum > 0) {
          const normalSumForSets = unitSum * maxSets;
          const promoSumForSets = comboPrice * maxSets;
          const disc = Math.max(0, +(normalSumForSets - promoSumForSets).toFixed(2));
          if (disc > best.discount) best = { discount: disc, promo: p };
        }
      }
    }
  }
  return best;
}

exports.checkoutCart = async (req, res, next) => {
  const cart_id = req.params.cart_id;
  try {
    const parsed = checkoutSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid checkout payload', issues: parsed.error.issues });
    }
    const { customer_id, order_type, customer_details, table_id } = parsed.data;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [carts] = await conn.query(
        `SELECT cart_id, customer_id, total_price FROM Carts WHERE cart_id = ? FOR UPDATE`,
        [cart_id]
      );
      if (carts.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Cart ไม่พบ' });
      }
      if (String(carts[0].customer_id) !== String(customer_id)) {
        await conn.rollback();
        return res.status(404).json({ message: 'Cart ไม่พบ หรือไม่เป็นของลูกค้าคนนี้' });
      }

      const [items] = await conn.query(
        `SELECT
           cd.cart_detail_id,
           cd.product_id,
           cd.amount,
           cd.price_each,
           p.Product_name AS product_name
         FROM cart_details cd
         LEFT JOIN Products p ON p.Product_id = cd.product_id
         WHERE cd.cart_id = ?`,
        [cart_id]
      );
      if (items.length === 0) {
        await conn.rollback();
        return res.status(400).json({ message: 'Cart ว่างเปล่า' });
      }

      let subtotal = 0;
      for (const it of items) {
        subtotal += Number(it.amount) * Number(it.price_each);
      }
      subtotal = +subtotal.toFixed(2);

      const promos = await fetchActivePromotions(conn);
      const { discount, promo } = pickBestPromotion(subtotal, items, promos);

      const finalTotal = +(subtotal - discount).toFixed(2);

      const orderStatus = 'C';
      const [r1] = await conn.execute(`
        INSERT INTO Orders
          (Customer_id, Order_date, Total_price, Order_status, Order_type, Table_id, Customer_details, Employee_id, Cart_id)
        VALUES
          (?, NOW(), ?, ?, ?, ?, ?, NULL, ?)
      `, [
        customer_id,
        finalTotal,
        orderStatus,
        order_type || 'ออนไลน์',
        table_id || null,
        customer_details || '',
        cart_id
      ]);
      const order_id = r1.insertId;

      // เดิมใน checkoutCart มี for-loop ที่ใช้ CONCAT(...5 digits...)
      // ให้แทนที่ทั้ง for-loop ด้วยโค้ดนี้
      for (const it of items) {
        const detailId = await genOrderDetailId(conn); // D000..D999 ยาวไม่เกิน 4
        await conn.execute(`
          INSERT INTO Order_Details
            (Detail_id, Order_id, Product_id, Amount, Price_each, Promotion_id)
          VALUES
            (?, ?, ?, ?, ?, ?)
        `, [
          detailId,
          order_id,
          it.product_id,
          it.amount,
          it.price_each,
          promo ? promo.promotion_id : null
        ]);
      }

      await conn.execute(`DELETE FROM cart_details WHERE cart_id = ?`, [cart_id]);
      await conn.execute(`DELETE FROM carts WHERE cart_id = ?`, [cart_id]);

      await conn.commit();

      return res.status(200).json({
        message: 'Checkout success',
        order_id,
        subtotal,
        discount,
        total: finalTotal,
        applied_promotion: promo ? {
          promotion_id: promo.promotion_id,
          name: promo.promotion_name,
          type: promo.type,
        } : null,
        items: items.map(it => ({
          product_id: it.product_id,
          product_name: it.product_name || '',
          amount: it.amount,
          price_each: it.price_each,
          line_total: +(+it.amount * +it.price_each).toFixed(2),
        }))
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    return next(err);
  }
};

exports.listOrdersAdmin = async (req, res, next) => {
  try {
    const {
      date,
      from, to,
      method,
      status,
      customer_id,
      q,
      page = 1,
      per_page = 20,
    } = req.query || {};

    const where = [];
    const params = [];

    // เงื่อนไขช่วงเวลา (อิงวันของ Payment)
    if (date) {
      where.push('DATE(p.Payment_date) = ?');
      params.push(date);
    } else if (from && to) {
      where.push('p.Payment_date >= ? AND p.Payment_date < DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(from, to);
    }

    if (method) { where.push('p.Payment_method = ?'); params.push(method); }
    if (status) { where.push('o.Order_status = ?'); params.push(status); }
    if (customer_id) { where.push('o.Customer_id = ?'); params.push(customer_id); }

    if (q) {
      where.push('(o.Order_id LIKE ? OR c.Customer_name LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    // แปลง page/per_page -> limit/offset แบบปลอดภัย
    const lim = Math.max(1, parseInt(per_page, 10) || 20);
    const pg = Math.max(1, parseInt(page, 10) || 1);
    const off = (pg - 1) * lim;

    // ── query หลัก (page)
    const sqlPage = `
      SELECT 
        o.Order_id,
        o.Customer_id,
        c.Customer_name,
        o.Order_date,
        o.Order_type,
        o.Order_status,
        p.Payment_id,
        p.Payment_method,
        p.Price_amount,
        p.Discount,
        (p.Price_amount - IFNULL(p.Discount,0)) AS Net_amount,
        p.Payment_date
      FROM Orders o
      LEFT JOIN Payments p ON p.Order_id = o.Order_id
      LEFT JOIN Customers c ON c.Customer_id = o.Customer_id
      ${whereSql}
      ORDER BY COALESCE(p.Payment_date, o.Order_date) DESC, o.Order_id DESC
      LIMIT ${lim} OFFSET ${off}
    `;

    // ── นับจำนวนทั้งหมดตามฟิลเตอร์
    const sqlCount = `
      SELECT COUNT(*) AS total
      FROM Orders o
      LEFT JOIN Payments p ON p.Order_id = o.Order_id
      LEFT JOIN Customers c ON c.Customer_id = o.Customer_id
      ${whereSql}
    `;

    // ── รวมยอดสุทธิทั้งหมดตามฟิลเตอร์
    const sqlSum = `
      SELECT SUM(p.Price_amount - IFNULL(p.Discount,0)) AS net_sum
      FROM Orders o
      LEFT JOIN Payments p ON p.Order_id = o.Order_id
      LEFT JOIN Customers c ON c.Customer_id = o.Customer_id
      ${whereSql}
    `;

    // ใช้พารามิเตอร์ชุดเดียวกันกับทั้ง 3 คำสั่ง
    const [rows] = await pool.execute(sqlPage, params);
    const [[cntRow]] = await pool.execute(sqlCount, params);
    const [[sumRow]] = await pool.execute(sqlSum, params);

    return res.status(200).json({
      items: rows.map(r => ({
        order_id: r.Order_id,
        customer_id: r.Customer_id,
        customer_name: r.Customer_name || '-',
        order_date: r.Order_date,
        order_type: r.Order_type,
        order_status: r.Order_status,
        payment_id: r.Payment_id || null,
        payment_method: r.Payment_method || '-',
        price_amount: Number(r.Price_amount || 0),
        discount: Number(r.Discount || 0),
        net_amount: Number(r.Net_amount || 0),
        payment_date: r.Payment_date,
      })),
      total: Number(cntRow?.total || 0),
      net_sum: Number(sumRow?.net_sum || 0),
      page: pg,
      per_page: lim,
    });
  } catch (err) {
    return next(err);
  }
};


