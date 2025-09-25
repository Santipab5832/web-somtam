const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/employees.controller');
const { verifyToken, requireRoles } = require('../middlewares/auth');

// OWNER เท่านั้น
router.get('/', verifyToken, requireRoles('OWNER'), ctrl.listEmployees);
router.post('/', verifyToken, requireRoles('OWNER'), ctrl.createEmployee);
router.put('/:employee_id', verifyToken, requireRoles('OWNER'), ctrl.updateEmployee);
router.delete('/:employee_id', verifyToken, requireRoles('OWNER'), ctrl.deleteEmployee);

module.exports = router;

