// src/routes/products.routes.js
const express = require('express');
const router = express.Router();
const { createProduct, getAllProducts, updateProduct, deleteProduct } = require('../controllers/products.controller');
const { verifyToken, requireRoles } = require('../middlewares/auth');

// เปิดให้ทุกคนเรียกได้ (ลูกค้าก็เรียกได้)
router.get('/', getAllProducts);

// ต้องล็อกอิน + เป็น OWNER/STAFF เท่านั้น
router.post('/', verifyToken, requireRoles('OWNER','STAFF'), createProduct);
router.put('/:product_id', verifyToken, requireRoles('OWNER','STAFF'), updateProduct);
router.delete('/:product_id', verifyToken, requireRoles('OWNER','STAFF'), deleteProduct);

module.exports = router;