// src/routes/uploads.routes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// โฟลเดอร์ปลายทาง: <project-root>/uploads
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

// ให้แน่ใจว่าโฟลเดอร์มีอยู่ (ถ้าไม่มีให้สร้าง)
function ensureUploadDir() {
    if (!fs.existsSync(UPLOAD_DIR)) {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
}

// สร้าง storage + กรองไฟล์ + limit
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        ensureUploadDir();
        cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
        const safe = (file.originalname || 'file').replace(/[^\w.\-]+/g, '_').toLowerCase();
        const ext = path.extname(safe);
        const base = path.basename(safe, ext);
        cb(null, `${Date.now()}_${base}${ext}`);
    },
});

const fileFilter = (_req, file, cb) => {
    if (/^image\//i.test(file.mimetype)) return cb(null, true);
    cb(new Error('Only image files are allowed'));
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

// ---------- Routes ----------
// รองรับทั้ง field name = "file" (เดิม) และ "image" (หน้า Reserve.jsx ตอนนี้)
// ใช้ upload.any() เพื่อรับหลายชื่อฟิลด์ได้
router.post('/image', upload.any(), (req, res) => {
    const f = (req.files && req.files[0]) || null;
    if (!f) return res.status(400).json({ message: 'No file' });

    // เสิร์ฟไฟล์ผ่าน /uploads/<filename> (static ใน server จะต้องเปิดไว้)
    const url = `${req.protocol}://${req.get('host')}/uploads/${f.filename}`;
    return res.status(201).json({ url, filename: f.filename });
});

module.exports = router;
