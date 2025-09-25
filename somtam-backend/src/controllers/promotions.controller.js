// src/controllers/promotions.controller.js
const pool = require('../utils/db');
const { z } = require('zod');

// helper แปลง Date -> YYYY-MM-DD
function ymd(d) {
    if (!d) return null;
    const dt = d instanceof Date ? d : new Date(d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d2 = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d2}`;
}

// สคีมาข้อมูลโปรโมชั่นตามสคีมาใหม่
const BaseSchema = z.object({
    promotion_id: z.string().min(1).max(20),
    promotion_name: z.string().min(1).max(255),
    description: z.string().optional().nullable().transform(v => v ?? ''),
    type: z.enum(['PERCENT', 'FIXED', 'COMBO', 'DISPLAY']),
    start_date: z.coerce.date(),
    end_date: z.coerce.date(),
    is_active: z.coerce.boolean().default(true)
});

// ฟิลด์เฉพาะแต่ละประเภท
const PercentSchema = z.object({
    min_amount: z.coerce.number().min(0).default(0),
    discount_percent: z.coerce.number().min(0).max(100),
    discount_amount: z.any().optional() // ไม่ใช้
});

const FixedSchema = z.object({
    min_amount: z.coerce.number().min(0).default(0),
    discount_amount: z.coerce.number().min(0),
    discount_percent: z.any().optional() // ไม่ใช้
});

const ComboSchema = z.object({
    combo_items: z.any().transform(v => {
        // รองรับทั้ง array และ string JSON
        if (Array.isArray(v)) return v;
        try { const parsed = JSON.parse(v); return Array.isArray(parsed) ? parsed : []; }
        catch { return []; }
    }).refine(a => Array.isArray(a) && a.length >= 2, { message: 'combo_items ต้องเป็น array ของ product_id อย่างน้อย 2 รายการ' }),
    combo_price: z.coerce.number().min(0.01)
});

// สร้างสคีมาสุดท้ายแบบตาม type
function validatePayload(body) {
    const base = BaseSchema.safeParse(body);
    if (!base.success) return base;

    const type = base.data.type;
    if (type === 'PERCENT') {
        return PercentSchema.merge(BaseSchema).safeParse(body);
    }
    if (type === 'FIXED') {
        return FixedSchema.merge(BaseSchema).safeParse(body);
    }
    if (type === 'COMBO') {
        return ComboSchema.merge(BaseSchema).safeParse(body);
    }
    // DISPLAY
    return BaseSchema.safeParse(body);
}

// ดึงโปรทั้งหมด หรือเฉพาะ active ด้วย query ?active=1
exports.list = async (req, res, next) => {
    try {
        const active = req.query.active === '1' || req.query.active === 'true';
        let sql = `
        SELECT
            Promotion_id   AS promotion_id,
            Promotion_name AS promotion_name,
            Description    AS description,
            Type           AS type,
            Min_amount     AS min_amount,
            Discount_percent AS discount_percent,
            Discount_amount  AS discount_amount,
            Combo_items    AS combo_items,
            Combo_price    AS combo_price,
            Start_date     AS start_date,
            End_date       AS end_date,
            Is_active      AS is_active
        FROM Promotions
        `;
        if (active) {
            sql += ` WHERE Is_active = 1 AND CURDATE() BETWEEN Start_date AND End_date `;
        }
        sql += ` ORDER BY Start_date DESC, Promotion_id ASC `;
        const [rows] = await pool.query(sql);
        // แปลง combo_items จาก JSON text -> array (ถ้าจำเป็น)
        const mapped = rows.map(r => ({
            ...r,
            combo_items: r.combo_items
                ? (typeof r.combo_items === 'string'
                    ? (() => { try { return JSON.parse(r.combo_items); } catch { return []; } })()
                    : r.combo_items)
                : null
        }));
        return res.json(mapped);
    } catch (err) { next(err); }
};

exports.active = async (req, res, next) => {
    // alias ของ list?active=1
    req.query.active = '1';
    return exports.list(req, res, next);
};

exports.getOne = async (req, res, next) => {
    try {
        const [rows] = await pool.query(`
        SELECT
            Promotion_id   AS promotion_id,
            Promotion_name AS promotion_name,
            Description    AS description,
            Type           AS type,
            Min_amount     AS min_amount,
            Discount_percent AS discount_percent,
            Discount_amount  AS discount_amount,
            Combo_items    AS combo_items,
            Combo_price    AS combo_price,
            Start_date     AS start_date,
            End_date       AS end_date,
            Is_active      AS is_active
        FROM Promotions
        WHERE Promotion_id = ?
        LIMIT 1
        `, [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'ไม่พบโปรโมชั่น' });
        const r = rows[0];
        return res.json({
            ...r,
            combo_items: r.combo_items
                ? (typeof r.combo_items === 'string'
                    ? (() => { try { return JSON.parse(r.combo_items); } catch { return []; } })()
                    : r.combo_items)
                : null
        });
    } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
    try {
        const parsed = validatePayload(req.body);
        if (!parsed.success) {
            return res.status(400).json({ message: 'Invalid promotion payload', issues: parsed.error.issues });
        }
        const v = parsed.data;

        await pool.execute(`
            INSERT INTO Promotions
                (Promotion_id, Promotion_name, Description, Type, Min_amount,
                Discount_percent, Discount_amount, Combo_items, Combo_price,
                Start_date, End_date, Is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
            v.promotion_id,
            v.promotion_name,
            v.description ?? '',
            v.type,
            v.min_amount ?? null,
            v.discount_percent ?? null,
            v.discount_amount ?? null,
            v.combo_items ? JSON.stringify(v.combo_items) : null,
            v.combo_price ?? null,
            ymd(v.start_date),
            ymd(v.end_date),
            v.is_active ? 1 : 0
        ]);

        return res.status(201).json({ message: 'สร้างโปรโมชั่นสำเร็จ', promotion_id: v.promotion_id });
    } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
    try {
        const id = req.params.id;

        // รวม id จาก params เข้า body เพื่อ validate
        const parsed = validatePayload({ ...req.body, promotion_id: id });
        if (!parsed.success) {
            return res.status(400).json({ message: 'Invalid promotion payload', issues: parsed.error.issues });
        }
        const v = parsed.data;

        const [r] = await pool.execute(`
            UPDATE Promotions
            SET Promotion_name = ?,
                Description = ?,
                Type = ?,
                Min_amount = ?,
                Discount_percent = ?,
                Discount_amount = ?,
                Combo_items = ?,
                Combo_price = ?,
                Start_date = ?,
                End_date = ?,
                Is_active = ?
            WHERE Promotion_id = ?
            `, [
            v.promotion_name,
            v.description ?? '',
            v.type,
            v.min_amount ?? null,
            v.discount_percent ?? null,
            v.discount_amount ?? null,
            v.combo_items ? JSON.stringify(v.combo_items) : null,
            v.combo_price ?? null,
            ymd(v.start_date),
            ymd(v.end_date),
            v.is_active ? 1 : 0,
            id
        ]);

        if (r.affectedRows === 0) return res.status(404).json({ message: 'ไม่พบโปรโมชั่น' });
        return res.json({ message: 'อัปเดตโปรโมชั่นสำเร็จ' });
    } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
    try {
        const [r] = await pool.execute(`DELETE FROM Promotions WHERE Promotion_id = ?`, [req.params.id]);
        if (r.affectedRows === 0) return res.status(404).json({ message: 'ไม่พบโปรโมชั่น' });
        return res.json({ message: 'ลบโปรโมชั่นสำเร็จ' });
    } catch (err) { next(err); }
};
