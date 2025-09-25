// src/routes/index.js
const express = require('express');
const router = express.Router();

/** 
 * หมายเหตุ: index.js อยู่ในโฟลเดอร์ "routes" แล้ว 
 * ดังนั้นการอ้างไฟล์พี่น้องให้ใช้ ./filename ไม่ใช่ ./routes/filename
 */

// Auth
router.use('/auth', require('./auth.routes'));

// Uploads (ถ้ามี)
try { router.use('/uploads', require('./uploads.routes')); } catch { /* optional */ }

// Products / Promotions / Customers / Employees
router.use('/products', require('./products.routes'));
router.use('/promotions', require('./promotions.routes'));
router.use('/customers', require('./customers.routes'));
router.use('/employees', require('./employees.routes'));

// Carts
router.use('/carts', require('./carts.routes'));
try { router.use('/carts-api', require('./carts.api.routes')); } catch { /* optional */ }

// Orders
// - ฝั่งลูกค้า (ที่ FE เรียก /api/orders, /api/orders/:id, /api/orders/checkout/:cart_id)
router.use('/orders', require('./orders.api.routes'));

// - ฝั่งพนักงาน (เช่น /api/orders/staff/…)
router.use('/orders/staff', require('./orders.staff.routes'));

// - ฝั่งเจ้าของ (ถ้าไฟล์นี้เป็นของ owner dashboard)
router.use('/owner/orders', require('./orders.routes'));

// Payments / Reports / Reservations (ถ้ามี)
router.use('/payments', require('./payments.routes'));          // ถ้าใช้ payments.routes.js
try { router.use('/payments-api', require('./payments.api.routes')); } catch { /* optional */ }

router.use('/reports', require('./reports.routes'));
router.use('/reservations', require('./reservation.routes'));


module.exports = router;