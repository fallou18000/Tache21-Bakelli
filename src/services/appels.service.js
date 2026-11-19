const repo = require('../repositories/appels.repo');
const HttpError = require('../utils/HttpError');
const { RESULTATS } = require('../utils/resultats');

const SENS = ['entrant', 'sortant', 'manque'];

// Statut du prospect déduit du résultat de l'appel (« pas de reponse » ne change rien)
const STATUT_PAR_RESULTAT = {
  'A rappeler': 'a relancer',
  'interesse': 'interesse',
  'tres interesse': 'interesse',
  'rdv obtenu': 'rdv',
  'devis demande': 'proposition',
  'vente': 'vendu',
  'pas interesse': 'perdu',
};

const texteOuNull = (v, max) => {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string' || v.length > max) throw new HttpError(400, 'Note invalide');
  return v.trim() || null;
};

exports.creer = async (user, body = {}) => {
  const { numero, sens, resultat = null, prospectId } = body;

  if (typeof numero !== 'string') throw new HttpError(400, 'Numéro requis');
  const chiffres = numero.replace(/\D/g, '').length;
  if (chiffres < 8 || chiffres > 15) throw new HttpError(400, 'Numéro invalide');

  if (!SENS.includes(sens)) throw new HttpError(400, 'Type d’appel invalide');

  if (resultat !== null && !RESULTATS.includes(resultat))
    throw new HttpError(400, 'Résultat invalide');

  const duree = body.duree ?? 0;
  if (!Number.isInteger(duree) || duree < 0 || duree > 86400)
    throw new HttpError(400, 'Durée invalide');

  // Date : par défaut maintenant, jamais dans le futur (5 minutes de tolérance)
  let dateHeure = null;
  if (body.dateHeure) {
    const d = new Date(body.dateHeure);
    if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 5 * 60 * 1000)
      throw new HttpError(400, 'Date invalide');
    dateHeure = d.toISOString();
  }

  // Le prospect : celui qu'on indique, sinon celui qui a ce numéro
  let pid = null;
  if (prospectId !== undefined && prospectId !== null) {
    if (!Number.isInteger(prospectId)) throw new HttpError(400, 'Prospect invalide');
    const p = await repo.prospectDuCommercial(user.entrepriseId, user.id, prospectId);
    if (!p) throw new HttpError(404, 'Prospect introuvable');
    pid = p.id;
  } else {
    pid = (await repo.prospectParNumero(user.entrepriseId, user.id, numero))?.id ?? null;
  }

  return repo.creer(user.id, {
    numero: numero.trim(),
    dateHeure,
    duree,
    sens,
    resultat: sens === 'manque' ? null : resultat,
    note: texteOuNull(body.note, 1000),
    prospectId: pid,
  });
};

exports.qualifier = async (user, id, body = {}) => {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Identifiant invalide');
  if (!RESULTATS.includes(body.resultat)) throw new HttpError(400, 'Résultat invalide');

  let montant = null;
  if (body.montant !== undefined && body.montant !== null) {
    if (!Number.isInteger(body.montant) || body.montant < 0)
      throw new HttpError(400, 'Montant invalide');
    if (body.resultat === 'vente') montant = body.montant;
  }

  let duree = null;
  if (body.duree !== undefined && body.duree !== null) {
    if (!Number.isInteger(body.duree) || body.duree < 0 || body.duree > 86400)
      throw new HttpError(400, 'Durée invalide');
    duree = body.duree;
  }

  // Prochaine action : une date dans le futur, à un an maximum
  let datePrevue = null;
  if (body.relance?.datePrevue) {
    const d = new Date(body.relance.datePrevue);
    const maintenant = Date.now();
    if (Number.isNaN(d.getTime()) || d.getTime() < maintenant - 60000
        || d.getTime() > maintenant + 366 * 86400000)
      throw new HttpError(400, 'Date de relance invalide');
    datePrevue = d.toISOString();
  }

  const a = await repo.qualifier(user.id, id, {
    resultat: body.resultat,
    note: texteOuNull(body.note, 1000),
    montant, duree, datePrevue,
    statut: STATUT_PAR_RESULTAT[body.resultat] ?? null,
  });
  if (!a) throw new HttpError(404, 'Appel introuvable');
  return a;
};

exports.supprimer = async (user, id) => {
  if (!Number.isInteger(id)) throw new HttpError(400, 'Identifiant invalide');
  if (!(await repo.supprimer(user.id, id)))
    throw new HttpError(404, 'Appel introuvable ou déjà qualifié');
  return { ok: true };
};