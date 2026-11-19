const { pool, query } = require('../config/db');

// Un prospect précis, seulement s'il appartient bien à ce commercial
exports.prospectDuCommercial = async (entrepriseId, userId, prospectId) => {
  const { rows } = await query(
    `SELECT id FROM prospect
     WHERE id = $1 AND entreprise_id = $2 AND commercial_id = $3`,
    [prospectId, entrepriseId, userId]
  );
  return rows[0];
};

// Retrouver le prospect du commercial qui a ce numéro
exports.prospectParNumero = async (entrepriseId, userId, numero) => {
  const { rows } = await query(
    `SELECT id FROM prospect
     WHERE entreprise_id = $1 AND commercial_id = $2
       AND telephone_normalise = normaliser_numero($3)
     LIMIT 1`,
    [entrepriseId, userId, numero]
  );
  return rows[0];
};

exports.creer = async (userId, a) => {
  const { rows } = await query(
    `WITH ins AS (
       INSERT INTO appel (numero, date_heure, duree, sens, resultat, note, user_id, prospect_id)
       VALUES ($1, COALESCE($2::timestamp, localtimestamp), $3, $4, $5, $6, $7, $8)
       RETURNING *
     )
     SELECT ins.id, ins.numero, ins.numero_normalise AS "numeroNormalise",
            ins.date_heure AS "dateHeure", ins.sens, ins.duree, ins.resultat, ins.note,
            ins.prospect_id AS "prospectId", p.nom AS prospect
     FROM ins LEFT JOIN prospect p ON p.id = ins.prospect_id`,
    [a.numero, a.dateHeure, a.duree, a.sens, a.resultat, a.note, userId, a.prospectId]
  );
  return rows[0];
};

// Qualification : résultat, note, statut du prospect et relance, en une seule transaction
exports.qualifier = async (userId, id, d) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `UPDATE appel
       SET resultat = $3, note = $4, montant = $5, duree = COALESCE($6::int, duree)
       WHERE id = $1 AND user_id = $2
       RETURNING id, resultat, note, montant, duree, prospect_id AS "prospectId"`,
      [id, userId, d.resultat, d.note, d.montant, d.duree]
    );
    const appel = rows[0];
    if (!appel) {
      await client.query('ROLLBACK');
      return null;
    }

    if (appel.prospectId && d.statut) {
      await client.query('UPDATE prospect SET statut = $2 WHERE id = $1', [appel.prospectId, d.statut]);
    }

    let relance = null;
    if (appel.prospectId && d.datePrevue) {
      // Une seule relance par appel : un renvoi réseau ne crée pas de doublon
      const r = await client.query(
        `INSERT INTO relance (date_prevue, type, note, appel_id, prospect_id)
         SELECT $1::timestamp, 'appel',
                COALESCE(left($2::text, 200), 'Rappel suite à l''appel'), $3::int, $4::int
         WHERE NOT EXISTS (SELECT 1 FROM relance WHERE appel_id = $3::int)
         RETURNING id, date_prevue AS "datePrevue"`,
        [d.datePrevue, d.note, appel.id, appel.prospectId]
      );
      relance = r.rows[0] ?? null;
    }

    await client.query('COMMIT');
    return { ...appel, relance };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
};

// Seuls les appels non qualifiés du commercial sont supprimables
exports.supprimer = async (userId, id) => {
  const { rowCount } = await query(
    `DELETE FROM appel
     WHERE id = $1 AND user_id = $2 AND resultat IS NULL AND sens <> 'manque'`,
    [id, userId]
  );
  return rowCount > 0;
};