const { getPool } = require('../db/pool');

async function findAllWithCounts() {
    const pool = getPool();
    const { rows } = await pool.query(`
        SELECT r.id, r.name, r.sort_order, COUNT(s.id)::int AS scout_count
        FROM ranks r
        LEFT JOIN scouts s ON s.rank_id = r.id
        GROUP BY r.id
        ORDER BY r.sort_order ASC, r.id ASC
    `);
    return rows;
}

async function findById(id) {
    const pool = getPool();
    const { rows } = await pool.query(
        'SELECT id, name, sort_order FROM ranks WHERE id = $1',
        [id]
    );
    return rows[0] || null;
}

async function ensureDefaultRank() {
    const pool = getPool();
    await pool.query(
        "INSERT INTO ranks (name, sort_order) VALUES ('Scout', 1) ON CONFLICT (name) DO NOTHING"
    );
}

async function findDefaultRank() {
    const pool = getPool();
    const preferred = await pool.query(
        "SELECT id, name, sort_order FROM ranks WHERE LOWER(name) = 'scout' LIMIT 1"
    );
    if (preferred.rows[0]) {
        return preferred.rows[0];
    }

    const fallback = await pool.query(
        'SELECT id, name, sort_order FROM ranks ORDER BY sort_order ASC, id ASC LIMIT 1'
    );
    return fallback.rows[0] || null;
}

async function create(name) {
    const pool = getPool();
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { rows: maxRows } = await client.query(
            'SELECT COALESCE(MAX(sort_order), 0)::int AS max_order FROM ranks'
        );
        const nextOrder = maxRows[0].max_order + 1;
        const { rows } = await client.query(
            'INSERT INTO ranks (name, sort_order) VALUES ($1, $2) RETURNING id, name, sort_order',
            [name, nextOrder]
        );
        await client.query('COMMIT');
        return rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

async function rename(id, name) {
    const pool = getPool();
    const { rows } = await pool.query(
        'UPDATE ranks SET name = $2 WHERE id = $1 RETURNING id, name, sort_order',
        [id, name]
    );
    return rows[0] || null;
}

async function reorder(orderedIds) {
    const pool = getPool();
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        for (let i = 0; i < orderedIds.length; i++) {
            await client.query(
                'UPDATE ranks SET sort_order = $2 WHERE id = $1',
                [orderedIds[i], i + 1]
            );
        }
        await client.query('COMMIT');
        return await findAllWithCounts();
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

async function deleteById(id) {
    const pool = getPool();
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const { rows: targetRows } = await client.query(
            'SELECT id, name FROM ranks WHERE id = $1 FOR UPDATE',
            [id]
        );
        if (!targetRows[0]) {
            await client.query('ROLLBACK');
            return null;
        }

        const { rows: usageRows } = await client.query(
            'SELECT COUNT(*)::int AS count FROM scouts WHERE rank_id = $1',
            [id]
        );
        if (usageRows[0].count > 0) {
            const err = new Error(`Rank is currently assigned to ${usageRows[0].count} scout(s).`);
            err.code = 'RANK_IN_USE';
            err.scoutCount = usageRows[0].count;
            throw err;
        }

        const { rows: totalRows } = await client.query(
            'SELECT COUNT(*)::int AS count FROM ranks'
        );
        if (totalRows[0].count <= 1) {
            const err = new Error('Cannot delete the last remaining rank.');
            err.code = 'LAST_RANK';
            throw err;
        }

        const { rows } = await client.query(
            'DELETE FROM ranks WHERE id = $1 RETURNING id, name',
            [id]
        );
        await client.query('COMMIT');
        return rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

module.exports = {
    findAllWithCounts,
    findById,
    ensureDefaultRank,
    findDefaultRank,
    create,
    rename,
    reorder,
    deleteById,
};
