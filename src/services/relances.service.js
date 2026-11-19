const repo = require('../repositories/relances.repo');
const teamService = require('./team.service');
const HttpError = require('../utils/HttpError');

const FILTRES = ['retard', 'aujourdhui', 'avenir'];
const TYPES = ['appel', 'rendez-vous', 'devis'];

exports.liste = async (user, { filtre }) => {
  if (filtre && !FILTRES.includes(filtre)) throw new HttpError(400, 'Filtre invalide');

  const ids = await teamService.teamIds(user);
  const [compteurs, items] = await Promise.all([
    repo.compteurs(user.entrepriseId, ids),
    repo.liste(user.entrepriseId, ids, filtre || null),
  ]);
  return { compteurs, items };
};

exports.creer = async (user, body = {}) => {
  if (!Number.isInteger(body.prospectId)) throw new HttpError(400, 'Prospect invalide');

  const d = new Date(body.datePrevue);
  const maintenant = Date.now();
  if (Number.isNaN(d.getTime()) || d.getTime() < maintenant - 60000
      || d.getTime() > maintenant + 366 * 86400000)
    throw new HttpError(400, 'Date invalide');

  const type = body.type ?? 'appel';
  if (!TYPES.includes(type)) throw new HttpError(400, 'Type invalide');

  let note = null;
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string' || body.note.length > 200)
      throw new HttpError(400, 'Note invalide');
    note = body.note.trim() || null;
  }

  const r = await repo.creer(user.entrepriseId, user.id, body.prospectId, d.toISOString(), type, note);
  if (!r) throw new HttpError(404, 'Prospect introuvable');
  return r;
};

exports.marquer = async (user, id, body = {}) => {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Identifiant invalide');
  if (typeof body.fait !== 'boolean') throw new HttpError(400, 'Valeur invalide');
  const r = await repo.marquer(user.id, id, body.fait);
  if (!r) throw new HttpError(404, 'Relance introuvable');
  return r;
};