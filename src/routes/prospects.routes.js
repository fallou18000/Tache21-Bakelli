const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/prospects.controller');

router.use(requireAuth);

router.get('/', ctrl.list);
router.post('/', requireRole('commercial'), ctrl.creer);
router.get('/:id', ctrl.fiche);
router.patch('/:id', requireRole('commercial'), ctrl.modifier);

module.exports = router;