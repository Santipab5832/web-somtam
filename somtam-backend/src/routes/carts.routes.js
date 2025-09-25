// src/routes/carts.routes.js
const express = require('express');
const router = express.Router();

const carts = require('../controllers/carts.controller');

// สร้าง/คืนตะกร้าจาก cart_id & customer_id
router.post('/', carts.createCart);

// เพิ่มสินค้าเข้าตะกร้า
router.post('/:cart_id/items', carts.addCartItem);

// ดูตะกร้าตาม cart_id
router.get('/:cart_id', carts.getCartById);

// ✅ กู้ตะกร้าตาม customer_id (สำหรับตอน localStorage หาย)
router.get('/by-customer/:customer_id', carts.getCartByCustomer);

module.exports = router;
