const express = require('express');
const router = express.Router();

const ctrl = require('../controllers/promotions.controller');
const auth = require('../middlewares/auth');

function ensure(fn, name) {
    if (typeof fn === 'function') return fn;
    return (req, res) => res.status(500).json({ message: `Middleware "${name}" is not loaded` });
}

// route ตรวจสุขภาพ (ช่วยดีบักเส้นทาง)
router.get('/_health', (req, res) => {
    res.json({
        routes: 'promotions',
        has_ctrl_list: typeof ctrl?.list,
        has_ctrl_getOne: typeof ctrl?.getOne,
        has_ctrl_create: typeof ctrl?.create,
        has_ctrl_update: typeof ctrl?.update,
        has_ctrl_remove: typeof ctrl?.remove,
    });
});

// ====== public ======
router.get('/', ctrl.list);
router.get('/active', ctrl.active);
router.get('/:id', ctrl.getOne);

// ====== owner only ======
const verifyToken = auth?.verifyToken;
const requireRoles = auth?.requireRoles;

router.post(
    '/',
    ensure(verifyToken, 'verifyToken'),
    ensure(requireRoles?.('OWNER'), 'requireRoles(OWNER)'),
    ctrl.create
);
router.put(
    '/:id',
    ensure(verifyToken, 'verifyToken'),
    ensure(requireRoles?.('OWNER'), 'requireRoles(OWNER)'),
    ctrl.update
);
router.delete(
    '/:id',
    ensure(verifyToken, 'verifyToken'),
    ensure(requireRoles?.('OWNER'), 'requireRoles(OWNER)'),
    ctrl.remove
);

module.exports = router;
