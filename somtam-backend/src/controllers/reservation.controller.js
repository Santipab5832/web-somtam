// src/controllers/reservation.controller.js
const pool = require('../utils/db');

// ---------- Helpers ----------
function genReservationId5Once() {
    const n = Math.floor(Math.random() * 1000);
    return 'TR' + String(n).padStart(3, '0'); // TR000 - TR999
}
async function genReservationId5Unique(conn) {
    for (let i = 0; i < 10; i++) {
        const cand = genReservationId5Once();
        const [[row]] = await conn.execute(
            `SELECT 1 FROM table_reservations WHERE reservation_id=? LIMIT 1`, [cand]
        );
        if (!row) return cand;
    }
    throw new Error('Cannot allocate unique reservation_id');
}

function parseSlotToTimes(dateStr, slotLabel) {
    const [s, e] = String(slotLabel || '').split('-');
    if (!/^\d{2}:\d{2}$/.test(s) || !/^\d{2}:\d{2}$/.test(e)) {
        throw new Error('Invalid slot_label, expected HH:MM-HH:MM');
    }
    const [y, m, d] = String(dateStr).split('-').map(Number);
    const [sh, sm] = s.split(':').map(Number);
    const [eh, em] = e.split(':').map(Number);
    const start = new Date(y, m - 1, d, sh, sm, 0);
    const end = new Date(y, m - 1, d, eh, em, 0);
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (dt) =>
        `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
    return { start: fmt(start), end: fmt(end) };
}
function within3Days(dateStr) {
    const base = new Date(); base.setHours(0, 0, 0, 0);
    const target = new Date(dateStr); target.setHours(0, 0, 0, 0);
    const diff = (target - base) / (24 * 60 * 60 * 1000);
    return diff >= 0 && diff <= 3;
}
async function hasOverlap(tableId, start, end) {
    // ชนกันถ้ามีช่วงทับกัน (P หรือ C)
    const [rows] = await pool.execute(
        `SELECT 1
       FROM table_reservations
      WHERE table_id = ?
        AND Reservation_status IN ('P','C')
        AND NOT (? >= end_time OR ? <= start_time)
      LIMIT 1`,
        [tableId, end, start]
    );
    return rows.length > 0;
}
function addHours(ts, hours) {
    const d = new Date(ts.replace(' ', 'T'));
    d.setHours(d.getHours() + hours);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// ---------- Controllers ----------

// POST /api/reservations (CUSTOMER/OWNER)
exports.createReservation = async (req, res, next) => {
    try {
        const { table_id, date, slot_label, reservation_slip } = req.body || {};
        const customer_id = req.user?.sub;
        if (!customer_id) return res.status(401).json({ message: 'Unauthorized' });

        if (!table_id || !date || !slot_label) {
            return res.status(400).json({ message: 'table_id, date (YYYY-MM-DD), slot_label are required' });
        }
        if (!reservation_slip) {
            return res.status(400).json({ message: 'Reservation slip is required' });
        }
        if (!within3Days(date)) {
            return res.status(400).json({ message: 'You can only reserve up to 3 days in advance' });
        }

        // ✅ โต๊ะต้องเป็น ONLINE และ Active เท่านั้น
        const [[t]] = await pool.execute(
            `SELECT table_id FROM tables
        WHERE table_id=? AND table_status='A' AND table_type='ONLINE' LIMIT 1`,
            [table_id]
        );
        if (!t) return res.status(400).json({ message: 'This table is not reservable online' });

        const { start, end } = parseSlotToTimes(date, slot_label);
        if (await hasOverlap(table_id, start, end)) {
            return res.status(409).json({ message: 'This table is already reserved at the selected time' });
        }
        const reconfirm_start = addHours(start, -2);
        const reconfirm_end = addHours(start, -1);
        const deposit = 200.00;

        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const reservation_id = (req.body.reservation_id && req.body.reservation_id.length <= 5)
                ? req.body.reservation_id
                : await genReservationId5Unique(conn);

            await conn.execute(
                `INSERT INTO table_reservations
          (reservation_id, customer_id, table_id,
           Reservation_dt, Reservation_status,
           reservation_slip, Deposit_amount,
           start_time, end_time, slot_label,
           reconfirm_start, reconfirm_end, created_at)
         VALUES (?, ?, ?, ?, 'P', ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
                [reservation_id, customer_id, table_id, start,
                    reservation_slip, deposit, start, end, slot_label, reconfirm_start, reconfirm_end]
            );

            await conn.execute(
                `INSERT INTO payments
           (order_id, reservation_id, payment_type,
            price_amount, payment_method, paid_slip, discount)
         VALUES (NULL, ?, 'Reservation', ?, 'Online', ?, 0.00)`,
                [reservation_id, deposit, reservation_slip]
            );

            await conn.commit();

            return res.status(201).json({
                reservation_id, customer_id, table_id,
                start_time: start, end_time: end, slot_label,
                Reservation_status: 'P',
                reservation_slip, Deposit_amount: deposit,
                reconfirm_start, reconfirm_end
            });
        } catch (e) {
            await conn.rollback();
            return next(e);
        } finally {
            conn.release();
        }
    } catch (err) {
        return next(err);
    }
};

// GET /api/reservations/my (CUSTOMER)
exports.getMyReservations = async (req, res, next) => {
    try {
        const customer_id = req.user?.sub;
        const [rows] = await pool.execute(
            `SELECT reservation_id, table_id, start_time, end_time, slot_label,
              Reservation_status, reservation_slip, Deposit_amount,
              Verified_by, Verified_at,
              reconfirm_start, reconfirm_end,
              Customer_confirmed_at, final_confirmed_at,
              Cancel_reason, Canceled_by_role, created_at
         FROM table_reservations
        WHERE customer_id = ?
        ORDER BY start_time DESC`,
            [customer_id]
        );

        const nowMs = Date.now();
        const mapped = rows.map(r => {
            const inWindow = r.reconfirm_start && r.reconfirm_end &&
                nowMs >= new Date(r.reconfirm_start).getTime() &&
                nowMs <= new Date(r.reconfirm_end).getTime();
            let derived = r.Reservation_status; // P/C/X base

            if (r.Reservation_status === 'C' && !r.Customer_confirmed_at) {
                derived = inWindow ? 'RECONFIRM_REQUIRED' : 'CONFIRMED_WAITING';
            }
            if (r.Reservation_status === 'C' && r.Customer_confirmed_at && !r.final_confirmed_at) {
                derived = 'WAIT_CONTACT';
            }
            if (r.Reservation_status === 'C' && r.final_confirmed_at) {
                derived = 'DONE';
            }
            if (r.Reservation_status === 'X') {
                derived = 'CANCELLED';
            }
            return { ...r, derived_status: derived };
        });

        return res.json(mapped);
    } catch (err) {
        return next(err);
    }
};

// GET /api/reservations/availability?date=YYYY-MM-DD&slot=HH:MM-HH:MM
exports.getTablesAvailability = async (req, res, next) => {
    try {
        const { date, slot } = req.query || {};
        if (!date || !slot) return res.status(400).json({ message: 'date and slot are required' });
        const { start, end } = parseSlotToTimes(date, slot);

        const [rows] = await pool.execute(
            `SELECT t.table_id, t.capacity,
              CASE
                WHEN EXISTS (
                  SELECT 1 FROM table_reservations r
                   WHERE r.table_id = t.table_id
                     AND r.Reservation_status = 'C'
                     AND NOT (? >= r.end_time OR ? <= r.start_time)
                ) THEN 'booked'
                WHEN EXISTS (
                  SELECT 1 FROM table_reservations r
                   WHERE r.table_id = t.table_id
                     AND r.Reservation_status = 'P'
                     AND NOT (? >= r.end_time OR ? <= r.start_time)
                ) THEN 'pending'
                ELSE 'free'
              END AS status
         FROM tables t
        WHERE t.table_status = 'A'
          AND t.table_type   = 'ONLINE'         -- << ใช้เฉพาะโต๊ะจองออนไลน์
        ORDER BY t.table_id`,
            [end, start, end, start]
        );

        return res.json(rows);
    } catch (err) {
        return next(err);
    }
};


// PATCH /api/reservations/:reservation_id/verify (STAFF/OWNER)
exports.verifyReservation = async (req, res, next) => {
    const { reservation_id } = req.params;
    const empId = (req.user?.sub || '').toString();
    try {
        const [[row]] = await pool.execute(
            `SELECT Reservation_status FROM table_reservations WHERE reservation_id=? LIMIT 1`,
            [reservation_id]
        );
        if (!row) return res.status(404).json({ message: 'Reservation not found' });
        if (row.Reservation_status !== 'P') {
            return res.status(409).json({ message: 'Reservation cannot be verified in current status' });
        }

        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            await conn.execute(
                `UPDATE table_reservations
            SET Reservation_status='C',
                Verified_by=?, Verified_at=NOW()
          WHERE reservation_id=?`,
                [empId, reservation_id]
            );

            await conn.execute(
                `UPDATE payments
            SET confirmed_by = ?
          WHERE reservation_id = ? AND payment_type='Reservation'`,
                [empId, reservation_id]
            );

            await conn.commit();
        } catch (e) {
            await conn.rollback();
            throw e;
        } finally {
            conn.release();
        }

        return res.json({ message: 'Reservation verified (C)' });
    } catch (err) {
        return next(err);
    }
};

// PATCH /api/reservations/:reservation_id/confirm (CUSTOMER)
exports.confirmReservationByCustomer = async (req, res, next) => {
    const { reservation_id } = req.params;
    const customer_id = req.user?.sub;
    try {
        const [[r]] = await pool.execute(
            `SELECT Reservation_status, reconfirm_start, reconfirm_end, Customer_confirmed_at
         FROM table_reservations
        WHERE reservation_id=? AND customer_id=? LIMIT 1`,
            [reservation_id, customer_id]
        );
        if (!r) return res.status(404).json({ message: 'Reservation not found' });
        if (r.Reservation_status !== 'C') {
            return res.status(409).json({ message: 'Reservation is not ready for reconfirm' });
        }
        const now = new Date();
        if (!(r.reconfirm_start && r.reconfirm_end &&
            now >= new Date(r.reconfirm_start) &&
            now <= new Date(r.reconfirm_end))) {
            return res.status(400).json({ message: 'Reconfirm is allowed only within the window' });
        }

        await pool.execute(
            `UPDATE table_reservations
          SET Customer_confirmed_at = NOW()
        WHERE reservation_id=?`,
            [reservation_id]
        );

        return res.json({ message: 'Reservation reconfirmed by customer' });
    } catch (err) {
        return next(err);
    }
};

// PATCH /api/reservations/:reservation_id/final-confirm (STAFF/OWNER)
exports.finalConfirmByStaff = async (req, res, next) => {
    const { reservation_id } = req.params;
    try {
        const [[r]] = await pool.execute(
            `SELECT Reservation_status, Customer_confirmed_at
         FROM table_reservations
        WHERE reservation_id=? LIMIT 1`,
            [reservation_id]
        );
        if (!r) return res.status(404).json({ message: 'Reservation not found' });
        if (r.Reservation_status !== 'C' || !r.Customer_confirmed_at) {
            return res.status(409).json({ message: 'Customer has not reconfirmed yet' });
        }

        await pool.execute(
            `UPDATE table_reservations
          SET final_confirmed_at = NOW()
        WHERE reservation_id=?`,
            [reservation_id]
        );

        return res.json({ message: 'Reservation final-confirmed by staff/owner' });
    } catch (err) {
        return next(err);
    }
};

// GET /api/reservations (STAFF/OWNER)
exports.getReservations = async (_req, res, next) => {
    try {
        const [rows] = await pool.execute(
            `SELECT reservation_id, customer_id, table_id,
              start_time, end_time, slot_label,
              Reservation_status, reservation_slip, Deposit_amount,
              Verified_by, Verified_at,
              reconfirm_start, reconfirm_end,
              Customer_confirmed_at, final_confirmed_at,
              Cancel_reason, Canceled_by_role, created_at
         FROM table_reservations
        ORDER BY start_time DESC`
        );
        return res.json(rows);
    } catch (err) {
        return next(err);
    }
};

// PATCH /api/reservations/:reservation_id/cancel (STAFF/OWNER)
exports.cancelReservation = async (req, res, next) => {
    const { reservation_id } = req.params;
    const role = (req.user.role || '').toUpperCase();
    try {
        const [result] = await pool.execute(
            `UPDATE table_reservations
          SET Reservation_status = 'X',
              Canceled_by_role = ?,
              Cancel_reason = COALESCE(?, Cancel_reason)
        WHERE reservation_id = ? AND Reservation_status IN ('P','C')`,
            [role, req.body?.reason || null, reservation_id]
        );
        if (!result.affectedRows) {
            return res.status(404).json({ message: 'Reservation not found or cannot cancel in current status' });
        }
        return res.json({ message: 'Reservation canceled by staff/owner' });
    } catch (err) {
        return next(err);
    }
};

// PATCH /api/reservations/:reservation_id/cancel/my (CUSTOMER)
exports.cancelMyReservation = async (req, res, next) => {
    const { reservation_id } = req.params;
    const myCustomerId = req.user.sub;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 255) : null;

    try {
        const [[r]] = await pool.execute(
            `SELECT reservation_id,
              DATE(start_time) AS d,
              Reservation_status,
              final_confirmed_at
         FROM table_reservations
        WHERE reservation_id=? AND customer_id=?
        LIMIT 1`,
            [reservation_id, myCustomerId]
        );
        if (!r) return res.status(404).json({ message: 'Reservation not found or not yours' });

        // ห้ามยกเลิกถ้าเป็นวันจองแล้ว/เลยวัน หรือ DONE แล้ว
        const [[{ today }]] = await pool.execute(`SELECT CURDATE() AS today`);
        if (!(r.d > today)) {
            return res.status(409).json({ message: 'Cannot cancel on or after reservation day' });
        }
        if (r.final_confirmed_at) {
            return res.status(409).json({ message: 'Reservation already final-confirmed; cannot cancel' });
        }
        if (r.Reservation_status === 'X') {
            return res.status(409).json({ message: 'Reservation already cancelled' });
        }

        const [result] = await pool.execute(
            `UPDATE table_reservations
          SET Reservation_status='X',
              Canceled_by_role='CUSTOMER',
              Cancel_reason=?
        WHERE reservation_id=? AND customer_id=? AND final_confirmed_at IS NULL`,
            [reason, reservation_id, myCustomerId]
        );

        if (!result.affectedRows) {
            return res.status(409).json({ message: 'Unable to cancel reservation' });
        }
        return res.json({ message: 'Reservation cancelled (no refund per policy).' });
    } catch (err) {
        return next(err);
    }
};


// DELETE /api/reservations/:reservation_id (STAFF/OWNER) — ลบเฉพาะ P
exports.deletePendingReservation = async (req, res, next) => {
    const { reservation_id } = req.params;
    try {
        const [result] = await pool.execute(
            `DELETE FROM table_reservations
        WHERE reservation_id = ? AND Reservation_status = 'P'`,
            [reservation_id]
        );
        if (!result.affectedRows) {
            return res.status(404).json({ message: 'Pending reservation not found or already processed' });
        }
        return res.json({ message: 'Pending reservation deleted' });
    } catch (err) {
        return next(err);
    }
};

// PATCH /api/reservations/auto-cancel-reconfirm (STAFF/OWNER or CRON)
exports.autoCancelExpiredReconfirm = async (_req, res, next) => {
    try {
        const [result] = await pool.execute(
            `UPDATE table_reservations
          SET Reservation_status='X',
              Canceled_by_role='SYSTEM',
              Cancel_reason=COALESCE(Cancel_reason, 'Reconfirm window expired')
        WHERE Reservation_status='C'
          AND Customer_confirmed_at IS NULL
          AND reconfirm_end IS NOT NULL
          AND NOW() > reconfirm_end`
        );
        return res.json({ message: 'Auto-cancel completed', affected: result.affectedRows });
    } catch (err) {
        return next(err);
    }
};

// GET /api/reservations/today?date=YYYY-MM-DD&slot=HH:MM-HH:MM&status=P|C|X
// roles: STAFF, OWNER
exports.getReservationsByDate = async (req, res, next) => {
    try {
        // เพิ่ม q
        const { date, slot, status, q } = req.query || {};
        const [[{ today }]] = await pool.execute(`SELECT CURDATE() AS today`);
        const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today;

        const params = [targetDate];
        let extra = '';

        if (slot) { extra += ' AND r.slot_label = ?'; params.push(slot); }
        if (status && /^(P|C|X)$/.test(status)) { extra += ' AND r.Reservation_status = ?'; params.push(status); }

        // ✅ ถ้ามี q ให้ค้นหาหลายคอลัมน์ (LIKE)
        if (q && q.trim()) {
            const kw = `%${q.trim()}%`;
            extra += ` AND (
        r.reservation_id LIKE ? OR
        c.customer_name LIKE ? OR
        c.customer_tel  LIKE ? OR
        r.table_id      LIKE ? OR
        r.slot_label    LIKE ?
      )`;
            params.push(kw, kw, kw, kw, kw);
        }

        const [rows] = await pool.execute(
            `SELECT r.reservation_id, r.customer_id, r.table_id,
              r.start_time, r.end_time, r.slot_label,
              r.Reservation_status, r.reservation_slip, r.Deposit_amount,
              r.Verified_by, r.Verified_at,
              r.reconfirm_start, r.reconfirm_end,
              r.Customer_confirmed_at, r.final_confirmed_at,
              r.Cancel_reason, r.Canceled_by_role, r.created_at,
              c.customer_name AS customer_name,
              c.customer_tel  AS customer_phone
         FROM table_reservations r
         LEFT JOIN customers c ON c.customer_id = r.customer_id
        WHERE DATE(r.start_time) = ? ${extra}
        ORDER BY r.start_time ASC, r.table_id ASC`,
            params
        );

        const nowMs = Date.now();
        const mapped = rows.map(r => {
            const inWindow = r.reconfirm_start && r.reconfirm_end &&
                nowMs >= new Date(r.reconfirm_start).getTime() &&
                nowMs <= new Date(r.reconfirm_end).getTime();

            let derived = r.Reservation_status;
            if (r.Reservation_status === 'C' && !r.Customer_confirmed_at) {
                derived = inWindow ? 'RECONFIRM_REQUIRED' : 'CONFIRMED_WAITING';
            }
            if (r.Reservation_status === 'C' && r.Customer_confirmed_at && !r.final_confirmed_at) {
                derived = 'WAIT_CONTACT';
            }
            if (r.Reservation_status === 'C' && r.final_confirmed_at) {
                derived = 'DONE';
            }
            if (r.Reservation_status === 'X') {
                derived = 'CANCELLED';
            }
            return { ...r, derived_status: derived };
        });

        return res.json({ date: targetDate, items: mapped });
    } catch (err) {
        return next(err);
    }
};
