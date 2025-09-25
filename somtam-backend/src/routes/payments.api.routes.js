const r = require('express').Router();
const ctrl = require('../controllers/payments.controller');

// อนาคตค่อยครอบสิทธิ์ owner/staff
r.post('/', ctrl.createPayment);            // ลูกค้าชำระ/อัปสลิป
r.patch('/:payment_id/confirm', ctrl.confirmPayment); // เจ้าของร้านกดยืนยัน (กรณี QR)

module.exports = r;
