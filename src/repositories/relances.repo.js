const { query } = require('../config/db');

const RETARD = `r.date_prevue < date_trunc('day', now())`;
const AUJOURDHUI = `r.date_prevue >= date_trunc('day', now())
                    AND r.date_prevue < date_trunc('day', now()) + interval '1 day'`;
const AVENIR = `r.date_prevue >= date_trunc('day', now()) + interval '1 day'`;
const FILTRES = { retard: RETARD, aujourdhui: AUJOURDHUI, avenir: AVENIR };

const BASE = `FROM relance r
  JOIN prospect p ON p.id = r.prospect_id
  JOIN users u ON u.id = p.commercial_id
  WHERE p.entreprise_id = $1 AND p.commercial_id = ANY($2) AND r.fait = FALSE`;

exports.compteurs = async (entrepriseId, userIds) => {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS toutes,
            COUNT(*) FILTER (WHERE ${RETARD})::int AS retard,
            COUNT(*) FILTER (WHERE ${AUJOURDHUI})::int AS aujourdhui,
            COUNT(*) FILTER (WHERE ${AVENIR})::int AS avenir
     ${BASE}`,
    [entrepriseId, userIds]
  );
  return rows[0];
};

exports.liste = async (entrepriseId, userIds, filtre) => {
  const condition = filtre ? `AND ${FILTRES[filtre]}` : '';
  const { rows } = await query(
    `SELECT r.id, r.type, r.note, COALESCE(r.note, r.type) AS libelle,
            r.date_prevue AS "datePrevue",
            (${RETARD}) AS "enRetard",
            p.id AS "prospectId", p.nom AS prospect, p.societe AS entreprise,
            json_build_object('id', u.id, 'nom', u.nom) AS commercial
     ${BASE} ${condition}
     ORDER BY r.date_prevue`,
    [entrepriseId, userIds]
  );
  return rows;
};


// Programmer une relance : l'INSERT ne réussit que si le prospect appartient au commercial
exports.creer = async (entrepriseId, userId, prospectId, datePrevue, type, note) => {
  const { rows } = await query(
    `INSERT INTO relance (date_prevue, type, note, prospect_id)
     SELECT $4::timestamp, $5::text, $6::text, p.id
     FROM prospect p
     WHERE p.id = $1::int AND p.entreprise_id = $2 AND p.commercial_id = $3
     RETURNING id, date_prevue AS "datePrevue", type, note, fait`,
    [prospectId, entrepriseId, userId, datePrevue, type, note]
  );
  return rows[0];
};

exports.marquer = async (userId, id, fait) => {
  const { rows } = await query(
    `UPDATE relance SET fait = $3
     FROM prospect p
     WHERE relance.id = $1 AND p.id = relance.prospect_id AND p.commercial_id = $2
     RETURNING relance.id, relance.fait`,
    [id, userId, fait]
  );
  return rows[0];
};