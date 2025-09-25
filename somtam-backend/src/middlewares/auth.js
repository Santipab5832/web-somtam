// src/middlewares/auth.js
const jwt = require('jsonwebtoken');

/** ดึง Bearer token จาก header */
function getBearerToken(req) {
  const h = req.headers.authorization || req.headers.Authorization || '';
  if (!h) return '';
  const [type, token] = h.split(' ');
  return (type?.toLowerCase() === 'bearer') ? token : '';
}

/** normalize role ให้เป็นตัวพิมพ์ใหญ่ และ map EMPLOYEE => STAFF */
function normalizeRole(r) {
  const v = String(r || '').toUpperCase();
  if (v === 'EMPLOYEE') return 'STAFF';
  return v;
}

/** ตรวจว่า login แล้ว (มี token ถูกต้อง) -> ผูก req.user */
function verifyToken(req, res, next) {
  try {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ message: 'Missing or invalid token' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // ตัวอย่าง payload ตอน login: { sub, name, role, ... }
    req.user = {
      ...payload,
      role: normalizeRole(payload.role),
    };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

/** ตรวจบทบาท (รับได้หลายบทบาท) */
function requireRoles(...allowed) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Unauthenticated' });

    const role = normalizeRole(req.user.role);              // OWNER / STAFF / CUSTOMER
    const normalized = allowed.map(normalizeRole);          // แปลง allow ให้ตรงรูปแบบเดียวกัน

    // OWNER เป็น superuser สำหรับสิทธิ์ของพนักงานโดยปริยาย
    if (role === 'OWNER') {
      // หาก endpoint อนุญาตเฉพาะ CUSTOMER จริง ๆ ให้กำหนด requireRoles('customer')
      if (normalized.length === 1 && normalized[0] === 'CUSTOMER') {
        return res.status(403).json({ message: 'Forbidden for owner' });
      }
      return next();
    }

    if (normalized.includes(role)) return next();
    return res.status(403).json({ message: 'Forbidden' });
  };
}

/** alias ให้ใช้ชื่อแบบใหม่ได้ด้วย */
const requireAuth = verifyToken;
function requireRole(allow) {
  const list = Array.isArray(allow) ? allow : [allow];
  return requireRoles(...list);
}

module.exports = { verifyToken, requireRoles, requireAuth, requireRole };
