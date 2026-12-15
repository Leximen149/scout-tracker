const { Pool } = require('pg');
const config = require('../config');

let pool = null;

// pg currently treats sslmode=require/prefer/verify-ca as verify-full and prints a
// deprecation warning. Neon (and most managed Postgres) present valid certificates,
// so we make that explicit: same security today, no warning, and no silent
// downgrade when pg v9 adopts libpq semantics.
function normalizeConnectionString(url) {
    return url.replace(/([?&])sslmode=(require|prefer|verify-ca)(?=&|$)/i, '$1sslmode=verify-full');
}

function createPool() {
    if (!config.databaseUrl) {
        throw new Error('DATABASE_URL environment variable is required.');
    }

    const poolConfig = {
        connectionString: normalizeConnectionString(config.databaseUrl),
        // Serverless instances (Vercel) each get their own pool, so keep them small.
        max: Number(process.env.DATABASE_POOL_MAX) || (process.env.VERCEL ? 3 : 10),
        idleTimeoutMillis: 30_000,
        // Neon computes can scale to zero; the first connection after a cold start
        // may take a few seconds.
        connectionTimeoutMillis: 15_000,
        keepAlive: true,
    };

    // Only used when the connection string has no sslmode of its own
    // (e.g. a self-hosted database with a self-signed certificate).
    if (config.databaseSsl && !/[?&]sslmode=/i.test(config.databaseUrl)) {
        poolConfig.ssl = { rejectUnauthorized: false };
    }

    const newPool = new Pool(poolConfig);

    // An idle client can be disconnected by the server (Neon suspends idle
    // computes). Without this listener the 'error' event would crash the process.
    newPool.on('error', (err) => {
        console.error('Idle database client error:', err.code || err.message);
    });

    return newPool;
}

function getPool() {
    if (!pool) {
        pool = createPool();
    }
    return pool;
}

function setPool(customPool) {
    pool = customPool;
}

async function closePool() {
    if (pool && typeof pool.end === 'function') {
        await pool.end();
        pool = null;
    }
}

module.exports = {
    getPool,
    setPool,
    closePool,
    normalizeConnectionString,
};
