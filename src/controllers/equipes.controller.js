
const service = require('../services/equipes.service');

exports.lister = async (req, res) => {
  res.json(await service.lister(req.user));
};
exports.creer = async (req, res) => {
  res.status(201).json(await service.creer(req.user, req.body));
};
exports.modifier = async (req, res) => {
  res.json(await service.modifier(req.user, Number(req.params.id), req.body));
};
exports.supprimer = async (req, res) => {
  res.json(await service.supprimer(req.user, Number(req.params.id)));
};
