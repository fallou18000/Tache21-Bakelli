const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/equipes.controller');

router.use(requireAuth);

router.get('/', requireRole('manager', 'admin'), ctrl.lister);
router.post('/', requireRole('manager'), ctrl.creer);
router.patch('/:id', requireRole('manager'), ctrl.modifier);
router.delete('/:id', requireRole('manager'), ctrl.supprimer);

module.exports = router;