const { getPool } = require('../db/pool');

const SCOUT_SELECT = `
    SELECT
        s.id,
        s.full_name,
        s.college_id,
        s.college_email,
        s.phone_number,
        s.rank_id,
        r.name AS rank_name,
        s.whatsapp_status,
        s.created_at
    FROM scouts s
    INNER JOIN ranks r ON r.id = s.rank_id
`;

async function createScout({ full_name, college_id, college_email, phone_number, rank_id }) {
    const pool = getPool();
    const { rows } = await pool.query(
        `INSERT INTO scouts (full_name, college_id, college_email, phone_number, rank_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, full_name, college_id, college_email, phone_number, rank_id, whatsapp_status, created_at`,
        [full_name, college_id, college_email, phone_number, rank_id]
    );
    return rows[0];
}

async function findAll({ search = '' } = {}) {
    const pool = getPool();
    const trimmed = String(search || '').trim();

    if (!trimmed) {
        const { rows } = await pool.query(
            `${SCOUT_SELECT} ORDER BY s.created_at DESC, s.id DESC`
        );
        return rows;
    }

    const pattern = `%${trimmed}%`;
    const { rows } = await pool.query(
        `${SCOUT_SELECT}
         WHERE s.full_name ILIKE $1
            OR s.college_id ILIKE $1
            OR s.college_email ILIKE $1
            OR s.phone_number ILIKE $1
            OR r.name ILIKE $1
            OR s.whatsapp_status ILIKE $1
         ORDER BY s.created_at DESC, s.id DESC`,
        [pattern]
    );
    return rows;
}

async function findById(id) {
    const pool = getPool();
    const { rows } = await pool.query(
        `${SCOUT_SELECT} WHERE s.id = $1`,
        [id]
    );
    return rows[0] || null;
}

async function updateScout(id, { full_name, college_id, college_email, phone_number, rank_id, whatsapp_status }) {
    const pool = getPool();
    const { rows } = await pool.query(
        `UPDATE scouts
         SET full_name = $2,
             college_id = $3,
             college_email = $4,
             phone_number = $5,
             rank_id = $6,
             whatsapp_status = $7
         WHERE id = $1
         RETURNING id`,
        [id, full_name, college_id, college_email, phone_number, rank_id, whatsapp_status]
    );

    if (!rows[0]) {
        return null;
    }

    return await findById(id);
}

async function updateRank(id, rank_id) {
    const pool = getPool();
    const { rows } = await pool.query(
        'UPDATE scouts SET rank_id = $2 WHERE id = $1 RETURNING id',
        [id, rank_id]
    );
    if (!rows[0]) {
        return null;
    }
    return await findById(id);
}

async function markWhatsappInvited(ids) {
    const pool = getPool();
    const { rows } = await pool.query(
        `UPDATE scouts
         SET whatsapp_status = 'invited'
         WHERE id = ANY($1::int[])
         RETURNING id, whatsapp_status`,
        [ids]
    );
    return rows;
}

async function deleteById(id) {
    const pool = getPool();
    const { rows } = await pool.query(
        'DELETE FROM scouts WHERE id = $1 RETURNING id',
        [id]
    );
    return rows[0] || null;
}

async function getStats() {
    const pool = getPool();
    const { rows } = await pool.query(`
        SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE whatsapp_status = 'invited')::int AS invited,
            COUNT(*) FILTER (WHERE whatsapp_status = 'not_invited')::int AS not_invited,
            COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS joined_last_7_days,
            (SELECT COUNT(*)::int FROM ranks) AS ranks
        FROM scouts
    `);
    return rows[0];
}

module.exports = {
    getStats,
    createScout,
    findAll,
    findById,
    updateScout,
    updateRank,
    markWhatsappInvited,
    deleteById,
};
