const { getPool } = require('../db/pool');

async function checkConnection() {
    const pool = getPool();
    await pool.query('SELECT 1');
    return true;
}

module.exports = { checkConnection };
