const { getPool } = require('../db/pool');

async function get(key) {
    const pool = getPool();
    const { rows } = await pool.query(
        `SELECT s.key, s.value, s.updated_at, a.full_name AS updated_by_name
         FROM app_settings s
         LEFT JOIN admins a ON a.id = s.updated_by
         WHERE s.key = $1`,
        [key]
    );
    return rows[0] || null;
}

async function set(key, value, adminId) {
    const pool = getPool();
    await pool.query(
        `INSERT INTO app_settings (key, value, updated_by, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (key) DO UPDATE
         SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [key, value, adminId]
    );
    return get(key);
}

async function remove(key) {
    const pool = getPool();
    await pool.query('DELETE FROM app_settings WHERE key = $1', [key]);
}

module.exports = { get, set, remove };
