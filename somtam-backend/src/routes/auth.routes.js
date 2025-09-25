// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const authCtrl = require('../controllers/auth.controller');

// สมัครสมาชิก (ลูกค้า)
router.post('/register', authCtrl.register);

// ล็อกอิน (email หรือ telephone + password)
router.post('/login', authCtrl.login);

router.post('/login-any', authCtrl.loginAny);

module.exports = router;