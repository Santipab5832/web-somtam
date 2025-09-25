// src/routes/customers.routes.js
const express = require('express');
const router = express.Router();
const customers = require('../controllers/customers.controller');
const { verifyToken, requireRoles } = require('../middlewares/auth');

// ดึงลิสต์ลูกค้า (ใช้ในหน้า /owner/customers)
router.get('/',
  verifyToken, requireRoles('OWNER', 'STAFF'),
  customers.listCustomers
);

// สร้างลูกค้า
router.post('/',
  verifyToken, requireRoles('OWNER', 'STAFF'),
  customers.createCustomer
);

// แก้ไขลูกค้า
router.patch('/:id',
  verifyToken, requireRoles('OWNER', 'STAFF'),
  customers.updateCustomer
);
router.patch('/id/:customer_id',
  verifyToken, requireRoles('OWNER', 'STAFF'),
  customers.updateCustomer
);

// ลบลูกค้า
router.delete('/:id',
  verifyToken, requireRoles('OWNER'),
  customers.deleteCustomer
);
router.delete('/id/:customer_id',
  verifyToken, requireRoles('OWNER'),
  customers.deleteCustomer
);

module.exports = router;
