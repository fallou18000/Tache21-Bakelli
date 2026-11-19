const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/mobile.controller');

router.use(requireAuth, requireRole('commercial'));

router.get('/accueil', ctrl.accueil);
router.get('/performance', ctrl.performance);

module.exports = router;