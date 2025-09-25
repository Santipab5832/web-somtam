const router = require('express').Router();
const ctrl = require('../controllers/carts.controller');
// (ถ้าต้องจำกัดสิทธิ์ ค่อยครอบ verifyToken ทีหลัง)

router.get('/active/:customer_id', ctrl.getActiveCart);           // ดูตะกร้าที่เปิดอยู่ + รายการ
router.post('/active', ctrl.ensureActiveCart);                    // สร้าง/คืนค่า cart เปิดอยู่ {customer_id}
router.post('/:cart_id/items', ctrl.addItem);                     // {product_id, amount}
router.patch('/:cart_id/items/:product_id', ctrl.updateItem);     // {amount}
router.delete('/:cart_id/items/:product_id', ctrl.removeItem);    // ลบรายการ

module.exports = r;
