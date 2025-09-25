// src/routes/orders.staff.routes.js
const express = require('express');
const router = express.Router();

const { verifyToken, requireRoles } = require('../middlewares/auth');

// แยกใช้ 2 controller: ของ staff (list) และของ orders (detail + update)
const staffCtrl = require('../controllers/orders.staff.controller');
const ordersCtrl = require('../controllers/orders.controller');

// รายการออเดอร์ (STAFF/OWNER)
// GET /api/orders/staff?status=Pending|Paid|Cancelled
router.get(
    '/',
    verifyToken,
    requireRoles('STAFF', 'OWNER'),
    (req, res, next) => {
        if (typeof staffCtrl?.listForStaff === 'function') {
            return staffCtrl.listForStaff(req, res, next);
        }
        return res.status(501).json({ message: 'Not implemented' });
    }
);

// รายละเอียดออเดอร์
// GET /api/orders/staff/:order_id
router.get(
    '/:order_id',
    verifyToken,
    requireRoles('STAFF', 'OWNER'),
    (req, res, next) => {
        if (typeof ordersCtrl?.getById === 'function') {
            return ordersCtrl.getById(req, res, next);
        }
        return res.status(501).json({ message: 'Not implemented' });
    }
);

// เปลี่ยนสถานะออเดอร์
// PATCH /api/orders/staff/:order_id/status  body: { status: 'Pending'|'Paid'|'Cancelled' }
router.patch(
    '/:order_id/status',
    verifyToken,
    requireRoles('STAFF', 'OWNER'),
    (req, res, next) => {
        if (typeof ordersCtrl?.updateStatus === 'function') {
            return ordersCtrl.updateStatus(req, res, next);
        }
        return res.status(501).json({ message: 'Not implemented' });
    }
);

module.exports = router;
