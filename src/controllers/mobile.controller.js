const service = require('../services/mobile.service');

exports.accueil = async (req, res) => {
  res.json(await service.accueil(req.user));
};
exports.performance = async (req, res) => {
  res.json(await service.performance(req.user, req.query));
};