const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/relances.controller');

router.use(requireAuth);

router.get('/', requireRole('manager', 'admin', 'commercial'), ctrl.liste);
router.post('/', requireRole('commercial'), ctrl.creer);
router.patch('/:id', requireRole('commercial'), ctrl.marquer);

module.exports = router;