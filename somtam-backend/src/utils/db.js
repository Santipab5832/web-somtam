// src/utils/db.js
const mysql = require('mysql2/promise');
require('dotenv').config();

// สร้าง connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
  waitForConnections: true,
  connectionLimit: 10, // จำนวน connection สูงสุด
  queueLimit: 0
});

module.exports = pool;
