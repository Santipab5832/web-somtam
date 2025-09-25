// src/app.js
const express = require('express');
const cors = require('cors');
const path = require('path');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

const apiRoutes = require('./routes');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const cartsRoutes = require('./routes/carts.routes');
const paymentsRoutes = require('./routes/payments.routes');

// ให้เสิร์ฟไฟล์อัปโหลด
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/uploads', express.static(UPLOAD_DIR));

app.use('/api/carts', cartsRoutes);
app.use('/api/payments', paymentsRoutes);


// เมานท์ API ทั้งหมดไว้ใต้ /api
app.use('/api', apiRoutes);

// 404 สำหรับ API
app.use((req, res) => {
    return res.status(404).json({ message: 'Not Found' });
});

// handler error กลาง
app.use((err, req, res, next) => {
    console.error('API ERROR:', err);
    res.status(500).json({ message: err.message || 'Internal Server Error' });
});

module.exports = app;
