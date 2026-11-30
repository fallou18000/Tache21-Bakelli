
const repo = require('../repositories/equipes.repo');
const HttpError = require('../utils/HttpError');

function nomValide(v) {
  const n = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
  if (n.length < 2 || n.length > 100)
    throw new HttpError(400, 'Le nom de l’équipe doit contenir entre 2 et 100 caractères');
  return n;
}

// Le client choisit les ids : on vérifie que ce manager a le droit de les placer
async function membresValides(user, membres) {
  if (!Array.isArray(membres) || !membres.every(Number.isInteger))
    throw new HttpError(400, 'Liste de membres invalide');
  const uniques = [...new Set(membres)];
  const permis = new Set((await repo.disponibles(user.entrepriseId, user.id)).map((m) => m.id));
  if (!uniques.every((id) => permis.has(id))) throw new HttpError(404, 'Commercial introuvable');
  return uniques;
}

const doublon = (e) => (e.code === '23505'
  ? new HttpError(409, 'Vous avez déjà une équipe de ce nom') : e);

exports.lister = async (user) => {
  const estManager = user.role === 'manager';
  const [equipes, disponibles] = await Promise.all([
    repo.lister(user.entrepriseId, estManager ? user.id : null),
    estManager ? repo.disponibles(user.entrepriseId, user.id) : Promise.resolve([]),
  ]);
  return { equipes, disponibles, peutCreer: estManager };
};

exports.creer = async (user, body = {}) => {
  const nom = nomValide(body.nom);
  const membres = await membresValides(user, body.membres ?? []);
  try {
    return await repo.creer(user.entrepriseId, user.id, nom, membres);
  } catch (e) {
    throw doublon(e);
  }
};

exports.modifier = async (user, id, body = {}) => {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Identifiant invalide');
  const nom = nomValide(body.nom);
  const membres = await membresValides(user, body.membres ?? []);
  try {
    const e = await repo.modifier(user.entrepriseId, user.id, id, nom, membres);
    if (!e) throw new HttpError(404, 'Équipe introuvable');
    return e;
  } catch (e) {
    throw doublon(e);
  }
};

exports.supprimer = async (user, id) => {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Identifiant invalide');
  if (!(await repo.supprimer(user.entrepriseId, user.id, id)))
    throw new HttpError(404, 'Équipe introuvable');
  return { ok: true };
};
