const repo = require('../repositories/prospects.repo');
const teamService = require('./team.service');
const HttpError = require('../utils/HttpError');

const STATUTS = ['a contacter', 'interesse', 'rdv', 'proposition', 'a relancer', 'vendu', 'perdu'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Texte facultatif : null si absent ou vide, erreur 400 si trop long
function texte(v, libelle, { min = 0, max }) {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') throw new HttpError(400, `${libelle} invalide`);
  const t = v.trim();
  if (t && (t.length < min || t.length > max)) throw new HttpError(400, `${libelle} invalide`);
  return t || null;
}

function verifierTelephone(t) {
  const n = t.replace(/\D/g, '').length;
  if (n < 8 || n > 15) throw new HttpError(400, 'Numéro invalide');
}

exports.list = async (user, { search, statut } = {}) => {
  if (statut && !STATUTS.includes(statut)) throw new HttpError(400, 'Statut invalide');

  const terme = typeof search === 'string' ? search.trim().slice(0, 60) : '';
  const pattern = terme ? `%${terme.replace(/[\\%_]/g, '\\$&')}%` : null;
  const digits = terme.replace(/\D/g, '');

  const ids = await teamService.teamIds(user);
  return repo.list(user.entrepriseId, ids, { statut: statut || null, pattern, digits });
};

exports.fiche = async (user, id) => {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Identifiant invalide');
  const ids = await teamService.teamIds(user);
  const p = await repo.fiche(user.entrepriseId, ids, id);
  if (!p) throw new HttpError(404, 'Prospect introuvable');
  const [appels, relances] = await Promise.all([repo.appels(id), repo.relances(id)]);
  return { ...p, appels, relances };
};

exports.creer = async (user, body = {}) => {
  const nom = texte(body.nom, 'Nom', { min: 2, max: 100 });
  if (!nom) throw new HttpError(400, 'Nom requis');
  const telephone = texte(body.telephone, 'Numéro', { max: 30 });
  if (!telephone) throw new HttpError(400, 'Numéro requis');
  verifierTelephone(telephone);
  const email = texte(body.email, 'Email', { max: 150 });
  if (email && !EMAIL.test(email)) throw new HttpError(400, 'Email invalide');

  if (await repo.parNumero(user.entrepriseId, telephone))
    throw new HttpError(409, 'Un prospect avec ce numéro existe déjà');

  return repo.creer(user.entrepriseId, user.id, {
    nom, telephone, email,
    societe: texte(body.societe, 'Entreprise', { max: 150 }),
    ville: texte(body.ville, 'Ville', { max: 100 }),
    origine: texte(body.origine, 'Origine', { max: 100 }),
  });
};

exports.modifier = async (user, id, body = {}) => {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Identifiant invalide');

  const c = {
    nom: texte(body.nom, 'Nom', { min: 2, max: 100 }),
    societe: texte(body.societe, 'Entreprise', { max: 150 }),
    ville: texte(body.ville, 'Ville', { max: 100 }),
    email: texte(body.email, 'Email', { max: 150 }),
    telephone: texte(body.telephone, 'Numéro', { max: 30 }),
    statut: body.statut ?? null,
  };
  if (c.statut && !STATUTS.includes(c.statut)) throw new HttpError(400, 'Statut invalide');
  if (c.telephone) verifierTelephone(c.telephone);
  if (c.email && !EMAIL.test(c.email)) throw new HttpError(400, 'Email invalide');

  const p = await repo.modifier(user.entrepriseId, user.id, id, c);
  if (!p) throw new HttpError(404, 'Prospect introuvable');
  return p;
};