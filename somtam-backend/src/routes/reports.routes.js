// src/routes/reports.routes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/reports.controller");
const { requireAuth, requireRoles } = require("../middlewares/auth");

// รายวัน: พนักงาน + เจ้าของ ดูได้
router.get("/daily", requireAuth, requireRoles("STAFF", "OWNER"), ctrl.getDaily);

// รายเดือน/รายปี: จำกัดเฉพาะเจ้าของ
router.get("/monthly", requireAuth, requireRoles("OWNER"), ctrl.getMonthly);
router.get("/yearly", requireAuth, requireRoles("OWNER"), ctrl.getYearly);

module.exports = router;
