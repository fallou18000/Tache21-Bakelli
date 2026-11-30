const { pool, query } = require('../config/db');

const COMMERCIAL = `(SELECT id FROM role WHERE nom = 'commercial')`;

// managerId null : toutes les équipes de l'entreprise (admin, en lecture)
exports.lister = async (entrepriseId, managerId) => {
  const { rows } = await query(
    `SELECT e.id, e.nom,
            COALESCE(
              json_agg(json_build_object('id', u.id, 'nom', u.nom, 'poste', u.poste) ORDER BY u.nom)
                FILTER (WHERE u.id IS NOT NULL),
              '[]'
            ) AS membres
     FROM equipe e
     JOIN departement d ON d.id = e.departement_id
     LEFT JOIN users u ON u.equipe_id = e.id AND u.role_id = ${COMMERCIAL}
     WHERE d.entreprise_id = $1 AND ($2::int IS NULL OR e.manager_id = $2)
     GROUP BY e.id, e.nom
     ORDER BY e.nom`,
    [entrepriseId, managerId]
  );
  return rows;
};

// Commerciaux que ce manager peut placer : les siens, ou ceux sans manager
exports.disponibles = async (entrepriseId, managerId) => {
  const { rows } = await query(
    `SELECT u.id, u.nom, u.poste, u.equipe_id AS "equipeId", e.nom AS equipe
     FROM users u
     LEFT JOIN equipe e ON e.id = u.equipe_id
     WHERE u.entreprise_id = $1 AND u.role_id = ${COMMERCIAL}
       AND (u.manager_id IS NULL OR u.manager_id = $2)
     ORDER BY u.nom`,
    [entrepriseId, managerId]
  );
  return rows;
};

// Place les commerciaux dans l'équipe et les rattache au manager
const affecter = (client, entrepriseId, managerId, equipeId, membres) =>
  client.query(
    `UPDATE users SET equipe_id = $3, manager_id = $2
     WHERE id = ANY($4::int[]) AND entreprise_id = $1
       AND role_id = ${COMMERCIAL}
       AND (manager_id IS NULL OR manager_id = $2)`,
    [entrepriseId, managerId, equipeId, membres]
  );

exports.creer = async (entrepriseId, managerId, nom, membres) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // equipe.departement_id est obligatoire : premier département de l'entreprise, sinon on le crée
    let dep = (await client.query(
      'SELECT id FROM departement WHERE entreprise_id = $1 ORDER BY id LIMIT 1', [entrepriseId]
    )).rows[0];
    if (!dep) {
      dep = (await client.query(
        `INSERT INTO departement (nom, entreprise_id) VALUES ('Ventes', $1) RETURNING id`, [entrepriseId]
      )).rows[0];
    }

    const { rows } = await client.query(
      `INSERT INTO equipe (nom, departement_id, manager_id) VALUES ($1, $2, $3) RETURNING id, nom`,
      [nom, dep.id, managerId]
    );
    await affecter(client, entrepriseId, managerId, rows[0].id, membres);

    await client.query('COMMIT');
    return rows[0];
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
};

exports.modifier = async (entrepriseId, managerId, id, nom, membres) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `UPDATE equipe e SET nom = $3
       FROM departement d
       WHERE e.id = $1 AND d.id = e.departement_id AND d.entreprise_id = $2 AND e.manager_id = $4
       RETURNING e.id, e.nom`,
      [id, entrepriseId, nom, managerId]
    );
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }

    // Ceux qui ne sont plus dans la liste quittent l'équipe, mais restent sous ce manager
    await client.query(
      `UPDATE users SET equipe_id = NULL
       WHERE equipe_id = $1 AND role_id = ${COMMERCIAL} AND NOT (id = ANY($2::int[]))`,
      [id, membres]
    );
    await affecter(client, entrepriseId, managerId, id, membres);

    await client.query('COMMIT');
    return rows[0];
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
};

// users.equipe_id est en ON DELETE SET NULL : les membres restent, sans équipe
exports.supprimer = async (entrepriseId, managerId, id) => {
  const { rowCount } = await query(
    `DELETE FROM equipe AS e USING departement AS d
     WHERE e.id = $1 AND d.id = e.departement_id AND d.entreprise_id = $2 AND e.manager_id = $3`,
    [id, entrepriseId, managerId]
  );
  return rowCount > 0;
};