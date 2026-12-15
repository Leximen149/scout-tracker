const fs = require('fs');
const path = require('path');
const { getPool } = require('./pool');

const MIGRATIONS_DIR = path.join(__dirname, '../../migrations');

async function runMigrations() {
    const pool = getPool();
    const client = await pool.connect();

    try {
        await client.query(`
            CREATE TABLE IF NOT EXISTS schema_migrations (
                filename TEXT PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);

        const { rows: appliedRows } = await client.query(
            'SELECT filename FROM schema_migrations'
        );
        const applied = new Set(appliedRows.map((row) => row.filename));

        if (!fs.existsSync(MIGRATIONS_DIR)) {
            return [];
        }

        const files = fs
            .readdirSync(MIGRATIONS_DIR)
            .filter((file) => /^\d+.*\.sql$/i.test(file))
            .sort();

        const newlyApplied = [];

        for (const file of files) {
            if (applied.has(file)) {
                continue;
            }

            const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');

            await client.query('BEGIN');
            try {
                // Serverless platforms may cold-start several instances at once.
                // A transaction-level advisory lock (also safe behind Neon's
                // connection pooler) makes them apply each migration only once.
                await client.query('SELECT pg_advisory_xact_lock(724519)');
                const { rowCount } = await client.query(
                    'SELECT 1 FROM schema_migrations WHERE filename = $1',
                    [file]
                );
                if (rowCount > 0) {
                    await client.query('COMMIT');
                    continue;
                }
                await client.query(sql);
                await client.query(
                    'INSERT INTO schema_migrations (filename) VALUES ($1)',
                    [file]
                );
                await client.query('COMMIT');
                newlyApplied.push(file);
            } catch (err) {
                await client.query('ROLLBACK');
                throw err;
            }
        }

        return newlyApplied;
    } finally {
        client.release();
    }
}

module.exports = { runMigrations };
