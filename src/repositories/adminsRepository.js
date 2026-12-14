const { getPool } = require('../db/pool');

async function countAdmins() {
    const pool = getPool();
    const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM admins');
    return rows[0].count;
}

async function findAll() {
    const pool = getPool();
    const { rows } = await pool.query(
        'SELECT id, full_name, email, must_change_password, created_at FROM admins ORDER BY created_at ASC, id ASC'
    );
    return rows;
}

async function findById(id) {
    const pool = getPool();
    const { rows } = await pool.query(
        'SELECT id, full_name, email, must_change_password, created_at FROM admins WHERE id = $1',
        [id]
    );
    return rows[0] || null;
}

async function findAuthByEmail(email) {
    const pool = getPool();
    const { rows } = await pool.query(
        'SELECT id, full_name, email, password_hash, must_change_password, created_at FROM admins WHERE LOWER(email) = LOWER($1)',
        [email]
    );
    return rows[0] || null;
}

async function findAuthById(id) {
    const pool = getPool();
    const { rows } = await pool.query(
        'SELECT id, full_name, email, password_hash, must_change_password FROM admins WHERE id = $1',
        [id]
    );
    return rows[0] || null;
}

async function createAdmin({ full_name, email, password_hash, must_change_password = false }) {
    const pool = getPool();
    const { rows } = await pool.query(
        `INSERT INTO admins (full_name, email, password_hash, must_change_password)
         VALUES ($1, $2, $3, $4)
         RETURNING id, full_name, email, must_change_password, created_at`,
        [full_name, email, password_hash, Boolean(must_change_password)]
    );
    return rows[0];
}

async function updatePassword(id, password_hash, must_change_password = false) {
    const pool = getPool();
    const { rows } = await pool.query(
        `UPDATE admins
         SET password_hash = $2, must_change_password = $3
         WHERE id = $1
         RETURNING id, full_name, email, must_change_password, created_at`,
        [id, password_hash, Boolean(must_change_password)]
    );
    return rows[0] || null;
}

async function deleteById(id, requestingAdminId) {
    if (Number(id) === Number(requestingAdminId)) {
        const err = new Error('You cannot delete your own account.');
        err.code = 'CANNOT_DELETE_SELF';
        throw err;
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const { rows: allAdmins } = await client.query(
            'SELECT id FROM admins FOR UPDATE'
        );
        if (allAdmins.length <= 1) {
            const err = new Error('Cannot delete the last admin account.');
            err.code = 'LAST_ADMIN';
            throw err;
        }

        const { rows } = await client.query(
            'DELETE FROM admins WHERE id = $1 RETURNING id, full_name, email',
            [id]
        );

        await client.query('COMMIT');
        return rows[0] || null;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

module.exports = {
    countAdmins,
    findAll,
    findById,
    findAuthByEmail,
    findAuthById,
    createAdmin,
    updatePassword,
    deleteById,
};
