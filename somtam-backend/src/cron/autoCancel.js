// src/cron/autoCancel.js
const cron = require('node-cron');
const axios = require('axios');

/**
 * ยิงทุก 10 นาทีเพื่อยกเลิกจองที่เลยช่วง reconfirm
 * NOTE: ใช้ BASE_URL ให้ตรง .env ของคุณ และตั้ง CRON_TOKEN เป็น token ของ OWNER/STAFF
 */
const BASE_URL = process.env.API_BASE_URL || 'http://localhost:4000/api';
const CRON_TOKEN = process.env.CRON_TOKEN; // ใส่ bearer token ของ OWNER/STAFF

function runOnce() {
    if (!CRON_TOKEN) return;
    axios.patch(`${BASE_URL}/reservations/auto-cancel-reconfirm`, {}, {
        headers: { Authorization: `Bearer ${CRON_TOKEN}` },
        timeout: 5000,
    }).catch(() => { });
}

function start() {
    // run when server starts
    setTimeout(runOnce, 3000);
    // run every 10 minutes
    cron.schedule('*/10 * * * *', runOnce);
}

module.exports = { start };
