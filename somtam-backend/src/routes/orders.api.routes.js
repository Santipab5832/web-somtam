// src/routes/orders.api.routes.js
const express = require('express');
const router = express.Router();

const ctrl = require('../controllers/orders.api.controller');
const { verifyToken, requireRoles } = require('../middlewares/auth');

// ลูกค้า checkout ตะกร้า → สร้างออเดอร์
router.post('/checkout/:cart_id', verifyToken, requireRoles('CUSTOMER'), ctrl.checkout);

// ลูกค้าดู “คำสั่งซื้อของฉัน” (รองรับ ?status=All|Pending|Paid|Cancelled)
router.get('/my', verifyToken, requireRoles('CUSTOMER'), ctrl.listMyOrders);

module.exports = router;
