require('dotenv').config();
const app = require('./app');

// ✅ ให้ใช้ตัวรวมเส้นทาง /api ที่ไฟล์ routes/index.js
// (ถ้าคุณมีอยู่แล้วใน app.js ก็ไม่ต้องซ้ำ)
const apiRouter = require('./routes');
app.use('/api', apiRouter);

// ใส่หลังจากอ่าน .env แล้ว
try { require('./cron/autoCancel').start(); } catch { /* optional */ }

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
