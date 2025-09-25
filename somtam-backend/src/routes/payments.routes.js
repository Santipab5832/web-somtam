// src/routes/payments.routes.js
const express = require('express');
const router = express.Router();

const ctrl = require('../controllers/payments.controller');
const { verifyToken } = require('../middlewares/auth');

// ลูกค้า/พนักงาน/เจ้าของ: ขอแค่ล็อกอินอยู่ (จะบังคับบทบาทในอนาคตได้)
router.post('/', verifyToken, ctrl.create);

module.exports = router;
