const service = require('../services/appels.service');

exports.creer = async (req, res) => {
  res.status(201).json(await service.creer(req.user, req.body));
};

exports.qualifier = async (req, res) => {
  res.json(await service.qualifier(req.user, Number(req.params.id), req.body));
};

exports.supprimer = async (req, res) => {
  res.json(await service.supprimer(req.user, Number(req.params.id)));
};