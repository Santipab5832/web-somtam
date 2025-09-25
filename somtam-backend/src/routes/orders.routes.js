// // src/routes/orders.routes.js
// const express = require('express');
// const router = express.Router();
// const ordersCtrl = require('../controllers/orders.controller');

// // เดิม
// router.post('/', ordersCtrl.createOrder);
// router.get('/history/:customer_id', ordersCtrl.listByCustomer);
// router.get('/:order_id', ordersCtrl.getById);
// router.patch('/:order_id/status', ordersCtrl.updateStatus);

// // ใหม่: เช็คเอาต์จาก cart (path สั้น ใช้ที่ root)
// router.post('/checkout/:cart_id', ordersCtrl.checkoutCart);

// module.exports = router;

// src/routes/orders.routes.js
const express = require('express');
const router = express.Router();
const ordersCtrl = require('../controllers/orders.controller');

// สร้างออเดอร์จาก cart
// เส้นทางเต็ม = POST /api/checkout/:cart_id
router.post('/:cart_id', ordersCtrl.createOrder);

module.exports = router;
