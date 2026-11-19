const service = require('../services/relances.service');

exports.liste = async (req, res) => {
  res.json(await service.liste(req.user, req.query));
};

exports.creer = async (req, res) => {
  res.status(201).json(await service.creer(req.user, req.body));
};
exports.marquer = async (req, res) => {
  res.json(await service.marquer(req.user, Number(req.params.id), req.body));
};