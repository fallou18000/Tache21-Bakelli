const { query } = require('../config/db');

exports.list = async (entrepriseId, userIds, { statut = null, pattern = null, digits = '' } = {}) => {
  const { rows } = await query(
    `SELECT id, nom, telephone, entreprise, ville, statut,
            "commercialAssigne", "derniereInteraction", "typeInteraction",
            "prochaineAction", "dateProchaineAction"
     FROM v_prospects_liste
     WHERE entreprise_id = $1 AND commercial_id = ANY($2)
       AND ($3::text IS NULL OR statut = $3::text)
       AND ($4::text IS NULL OR nom ILIKE $4::text OR entreprise ILIKE $4::text
            OR ($5::text <> '' AND regexp_replace(telephone, '[^0-9]', '', 'g') LIKE '%' || $5::text || '%'))
     ORDER BY id DESC`,
    [entrepriseId, userIds, statut, pattern, digits]
  );
  return rows;
};

exports.fiche = async (entrepriseId, userIds, id) => {
  const { rows } = await query(
    `SELECT id, nom, societe AS entreprise, ville, telephone, email, statut, origine
     FROM prospect
     WHERE id = $1 AND entreprise_id = $2 AND commercial_id = ANY($3)`,
    [id, entrepriseId, userIds]
  );
  return rows[0];
};

exports.appels = async (prospectId) => {
  const { rows } = await query(
    `SELECT id, date_heure AS "dateHeure", sens, duree, resultat, note
     FROM appel WHERE prospect_id = $1 ORDER BY date_heure DESC LIMIT 50`,
    [prospectId]
  );
  return rows;
};

exports.relances = async (prospectId) => {
  const { rows } = await query(
    `SELECT id, date_prevue AS "datePrevue", type, note, fait
     FROM relance WHERE prospect_id = $1 ORDER BY date_prevue DESC LIMIT 50`,
    [prospectId]
  );
  return rows;
};

exports.parNumero = async (entrepriseId, numero) => {
  const { rows } = await query(
    `SELECT id FROM prospect
     WHERE entreprise_id = $1 AND telephone_normalise = normaliser_numero($2)
     LIMIT 1`,
    [entrepriseId, numero]
  );
  return rows[0];
};

exports.creer = async (entrepriseId, userId, p) => {
  const { rows } = await query(
    `INSERT INTO prospect (nom, societe, ville, telephone, email, origine, statut,
                           entreprise_id, commercial_id)
     VALUES ($1, $2, $3, $4, $5, $6, 'a contacter', $7, $8)
     RETURNING id, nom, societe AS entreprise, ville, telephone, email, statut`,
    [p.nom, p.societe, p.ville, p.telephone, p.email, p.origine, entrepriseId, userId]
  );
  return rows[0];
};

// COALESCE : un champ absent n'est pas modifié
exports.modifier = async (entrepriseId, userId, id, c) => {
  const { rows } = await query(
    `UPDATE prospect SET
       nom = COALESCE($4, nom), societe = COALESCE($5, societe), ville = COALESCE($6, ville),
       email = COALESCE($7, email), telephone = COALESCE($8, telephone), statut = COALESCE($9, statut)
     WHERE id = $1 AND entreprise_id = $2 AND commercial_id = $3
     RETURNING id, nom, societe AS entreprise, ville, telephone, email, statut`,
    [id, entrepriseId, userId, c.nom, c.societe, c.ville, c.email, c.telephone, c.statut]
  );
  return rows[0];
};