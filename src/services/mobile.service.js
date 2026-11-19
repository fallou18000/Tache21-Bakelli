const statsRepo = require('../repositories/stats.repo');
const relancesRepo = require('../repositories/relances.repo');
const activitesRepo = require('../repositories/activites.repo');
const usersRepo = require('../repositories/users.repo');
const objectifsService = require('./objectifs.service');
const HttpError = require('../utils/HttpError');
const { bornes } = require('../utils/periodes');

const PERIODES = ['semaine', 'mois'];
const pct = (a, b, d = 0) => (b ? +((a / b) * 100).toFixed(d) : 0);

// Les chiffres d'un seul commercial, sur une période
const chiffres = async (entrepriseId, userId, debut, fin) =>
  (await statsRepo.parCommercial(entrepriseId, [userId], debut, fin))[0];

exports.accueil = async (user) => {
  const e = user.entrepriseId;
  const b = bornes('jour');

  const [moi, jour, relances, objectifs, recentes] = await Promise.all([
    usersRepo.findById(e, user.id),
    chiffres(e, user.id, b.debut, b.fin),
    relancesRepo.compteurs(e, [user.id]),
    objectifsService.calculer(e, [user.id], 'jour'),
    activitesRepo.liste(e, [user.id], null, 5, 0),
  ]);
  if (!moi || !jour) throw new HttpError(404, 'Commercial introuvable');

  return {
    prenom: moi.nom.split(' ')[0],
    aujourdhui: { appels: jour.appels, joints: jour.contacts, rdv: jour.rdv, ventes: jour.ventes },
    relances: { aujourdhui: relances.aujourdhui, retard: relances.retard },
    objectifsJour: (objectifs[0]?.objectifs ?? []).filter((o) => ['appels', 'rdv'].includes(o.type)),
    recentes,
  };
};

exports.performance = async (user, { periode = 'semaine' } = {}) => {
  if (!PERIODES.includes(periode)) throw new HttpError(400, 'Période invalide');

  const b = bornes(periode);
  const m = await chiffres(user.entrepriseId, user.id, b.debut, b.fin);
  if (!m) throw new HttpError(404, 'Commercial introuvable');

  return {
    periode,
    kpi: { appels: m.appels, joints: m.contacts, rdv: m.rdv, ventes: m.ventes },
    funnel: {
      appels: m.appels, contacts: m.contacts, interesses: m.interesses,
      rdv: m.rdv, propositions: m.propositions, ventes: m.ventes,
    },
    taux: {
      joignabilite: pct(m.contacts, m.appels, 1),
      contactRdv: pct(m.rdv, m.contacts, 1),
      rdvVente: pct(m.ventes, m.rdv, 1),
    },
  };
};