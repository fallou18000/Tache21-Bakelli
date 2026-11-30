const repo = require('../repositories/equipe.repo');
const teamService = require('./team.service');
const objectifsService = require('./objectifs.service');
const HttpError = require('../utils/HttpError');

const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);

exports.liste = async (user) => {
  const ids = await teamService.teamIds(user);
  const [commerciaux, progression] = await Promise.all([
    repo.listeCommerciaux(user.entrepriseId, ids),
    objectifsService.calculer(user.entrepriseId, ids, 'semaine'),
  ]);
  const parUser = new Map(progression.map((p) => [p.userId, p.global]));
  return commerciaux.map((c) => ({ ...c, objectif: parUser.get(c.id) ?? null }));
};

exports.audit = async (user, id) => {
  const ids = await teamService.teamIds(user);
  if (!ids.includes(id)) throw new HttpError(404, 'Commercial introuvable');

  const [profil, c, evolution, risques, progression] = await Promise.all([
    repo.profil(user.entrepriseId, id),
    repo.chiffres(id),
    repo.evolution(id),
    repo.prospectsARisque(user.entrepriseId, id),
    objectifsService.calculer(user.entrepriseId, [id], 'semaine'),
  ]);
  if (!profil) throw new HttpError(404, 'Commercial introuvable');

  return {
    profil,
    objectif: progression[0]?.global ?? null,
    activite: { appels: c.appels, contacts: c.contacts, tempsTotalSec: c.tempsTotalSec },
    resultats: { rdv: c.rdv, propositions: c.propositions, ventes: c.ventes },
    conversion: {
      appelContact: pct(c.contacts, c.appels),
      contactRdv: pct(c.rdv, c.contacts),
      rdvProposition: pct(c.propositions, c.rdv),
      propositionVente: pct(c.ventes, c.propositions),
    },
    evolution,
    prospectsARisque: risques,
  };
};