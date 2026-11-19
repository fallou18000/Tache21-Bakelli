const service = require('../services/prospects.service');

exports.list = async (req, res) => {
  res.json(await service.list(req.user, req.query));
};
exports.fiche = async (req, res) => {
  res.json(await service.fiche(req.user, Number(req.params.id)));
};
exports.creer = async (req, res) => {
  res.status(201).json(await service.creer(req.user, req.body));
};
exports.modifier = async (req, res) => {
  res.json(await service.modifier(req.user, Number(req.params.id), req.body));
};