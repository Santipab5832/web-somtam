// src/controllers/reports.controller.js
const pool = require("../utils/db");

/** mysql DECIMAL -> number */
const N = (v) => Number(v ?? 0);

/** YYYY-MM-DD -> ช่วงต้น/ท้ายวัน */
function dayRange(ymd) {
  const d = ymd || new Date().toISOString().slice(0, 10);
  return { date: d, start: `${d} 00:00:00`, end: `${d} 23:59:59` };
}

exports.getDaily = async (req, res, next) => {
  try {
    const { date } = req.query;
    const { date: day, start, end } = dayRange(date);

    // สรุป
    const [sumRows] = await pool.execute(
      `
      SELECT
        COUNT(p.payment_id)                AS payments_count,
        COALESCE(SUM(p.price_amount), 0)   AS net_amount,
        COALESCE(SUM(p.discount), 0)       AS total_discount
      FROM payments p
      JOIN orders o ON o.order_id = p.order_id
      WHERE o.\`Order_status\`='Paid'
        AND p.\`Payment_date\` BETWEEN ? AND ?
      `,
      [start, end]
    );

    const summary = {
      payments_count: N(sumRows[0]?.payments_count),
      total_discount: N(sumRows[0]?.total_discount),
      net_amount: N(sumRows[0]?.net_amount),
      gross_amount: N(sumRows[0]?.net_amount) + N(sumRows[0]?.total_discount),
    };

    // รายการ + ชื่อพนักงานที่ยืนยัน
    const [items] = await pool.execute(
      `
      SELECT
        o.order_id,
        o.order_date,
        o.order_type,
        o.\`Order_status\` AS order_status,
        o.total_price,
        p.price_amount,
        p.payment_method,
        p.confirmed_by,
        e.employee_name AS confirmed_by_name
      FROM payments p
      JOIN orders o     ON o.order_id = p.order_id
      LEFT JOIN employees e ON e.employee_id = p.confirmed_by
      WHERE o.\`Order_status\`='Paid'
        AND p.\`Payment_date\` BETWEEN ? AND ?
      ORDER BY o.order_date ASC, o.order_id ASC
      `,
      [start, end]
    );

    return res.json({ date: day, summary, items });
  } catch (err) {
    return next(err);
  }
};

exports.getMonthly = async (req, res, next) => {
  try {
    const year = String(req.query.year || new Date().getFullYear());
    const month = String(req.query.month || new Date().getMonth() + 1).padStart(2, "0");
    const from = `${year}-${month}-01 00:00:00`;
    const to = `${year}-${month}-31 23:59:59`;

    const [rows] = await pool.execute(
      `
      SELECT
        DATE(p.\`Payment_date\`)           AS d,
        COUNT(p.payment_id)                AS payments_count,
        COALESCE(SUM(p.discount), 0)       AS total_discount,
        COALESCE(SUM(p.price_amount), 0)   AS net_amount
      FROM payments p
      JOIN orders o ON o.order_id = p.order_id
      WHERE o.\`Order_status\`='Paid'
        AND p.\`Payment_date\` BETWEEN ? AND ?
      GROUP BY DATE(p.\`Payment_date\`)
      ORDER BY d ASC
      `,
      [from, to]
    );

    const items = rows.map(r => ({
      date: r.d,
      payments_count: N(r.payments_count),
      total_discount: N(r.total_discount),
      net_amount: N(r.net_amount),
      gross_amount: N(r.net_amount) + N(r.total_discount),
    }));

    const summary = items.reduce((acc, it) => ({
      payments_count: acc.payments_count + it.payments_count,
      total_discount: acc.total_discount + it.total_discount,
      net_amount: acc.net_amount + it.net_amount,
      gross_amount: acc.gross_amount + it.gross_amount,
    }), { payments_count: 0, total_discount: 0, net_amount: 0, gross_amount: 0 });

    return res.json({ year, month, summary, items });
  } catch (err) {
    return next(err);
  }
};

exports.getYearly = async (req, res, next) => {
  try {
    const year = String(req.query.year || new Date().getFullYear());
    const from = `${year}-01-01 00:00:00`;
    const to = `${year}-12-31 23:59:59`;

    const [rows] = await pool.execute(
      `
      SELECT
        DATE_FORMAT(p.\`Payment_date\`,'%Y-%m') AS ym,
        COUNT(p.payment_id)                      AS payments_count,
        COALESCE(SUM(p.discount), 0)            AS total_discount,
        COALESCE(SUM(p.price_amount), 0)        AS net_amount
      FROM payments p
      JOIN orders o ON o.order_id = p.order_id
      WHERE o.\`Order_status\`='Paid'
        AND p.\`Payment_date\` BETWEEN ? AND ?
      GROUP BY DATE_FORMAT(p.\`Payment_date\`,'%Y-%m')
      ORDER BY ym ASC
      `,
      [from, to]
    );

    const items = rows.map(r => ({
      year_month: r.ym,
      payments_count: N(r.payments_count),
      total_discount: N(r.total_discount),
      net_amount: N(r.net_amount),
      gross_amount: N(r.net_amount) + N(r.total_discount),
    }));

    const summary = items.reduce((acc, it) => ({
      payments_count: acc.payments_count + it.payments_count,
      total_discount: acc.total_discount + it.total_discount,
      net_amount: acc.net_amount + it.net_amount,
      gross_amount: acc.gross_amount + it.gross_amount,
    }), { payments_count: 0, total_discount: 0, net_amount: 0, gross_amount: 0 });

    return res.json({ year, summary, items });
  } catch (err) {
    return next(err);
  }
};
