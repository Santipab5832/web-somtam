// src/routes/reservation.routes.js
const express = require('express');
const router = express.Router();
const { verifyToken, requireRoles } = require('../middlewares/auth');
const reservationCtrl = require('../controllers/reservation.controller');

// จองโต๊ะ (CUSTOMER/OWNER)
router.post('/', verifyToken, requireRoles('CUSTOMER', 'OWNER'), reservationCtrl.createReservation);

// ดูทั้งหมด (STAFF/OWNER)
router.get('/', verifyToken, requireRoles('STAFF', 'OWNER'), reservationCtrl.getReservations);

// NEW: รายการของวัน (พร้อมฟิลเตอร์ slot/status)
router.get('/today',
    verifyToken, requireRoles('STAFF', 'OWNER'),
    reservationCtrl.getReservationsByDate
);

// ยืนยันสลิป (STAFF/OWNER)
router.patch('/:reservation_id/verify',
    verifyToken, requireRoles('STAFF', 'OWNER'),
    reservationCtrl.verifyReservation
);

// ลูกค้ายืนยันซ้ำ (CUSTOMER)
router.patch('/:reservation_id/confirm',
    verifyToken, requireRoles('CUSTOMER'),
    reservationCtrl.confirmReservationByCustomer
);

// ยืนยันสุดท้าย (STAFF/OWNER)
router.patch('/:reservation_id/final-confirm',
    verifyToken, requireRoles('STAFF', 'OWNER'),
    reservationCtrl.finalConfirmByStaff
);

// ยกเลิกโดยร้าน (STAFF/OWNER)
router.patch('/:reservation_id/cancel',
    verifyToken, requireRoles('STAFF', 'OWNER'),
    reservationCtrl.cancelReservation
);

// ลูกค้ายกเลิกของตัวเอง (CUSTOMER)
router.patch('/:reservation_id/cancel/my',
    verifyToken, requireRoles('CUSTOMER'),
    reservationCtrl.cancelMyReservation
);

// ลบเฉพาะที่ยัง P (STAFF/OWNER)
router.delete('/:reservation_id',
    verifyToken, requireRoles('STAFF', 'OWNER'),
    reservationCtrl.deletePendingReservation
);

// ตารางว่างตามวัน/รอบ (CUSTOMER/STAFF/OWNER)
router.get('/availability',
    verifyToken, requireRoles('CUSTOMER', 'STAFF', 'OWNER'),
    reservationCtrl.getTablesAvailability
);

// ของฉัน (CUSTOMER)
router.get('/my',
    verifyToken, requireRoles('CUSTOMER'),
    reservationCtrl.getMyReservations
);

module.exports = router;
