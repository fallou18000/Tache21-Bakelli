const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/appels.controller');

router.use(requireAuth, requireRole('commercial'));

router.post('/', ctrl.creer);
router.patch('/:id', ctrl.qualifier);
router.delete('/:id', ctrl.supprimer);

module.exports = router;