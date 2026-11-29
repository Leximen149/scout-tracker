const sqlite3 = require('sqlite3').verbose();
let sql;

const db = new sqlite3.Database('./scouts.db',sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,(err) => {
    if (err) {
        console.error(err.message);
    }
    console.log('Connected to the SQLite database.');
});

sql = `CREATE TABLE IF NOT EXISTS scouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    college_id TEXT UNIQUE NOT NULL,
    national_id TEXT UNIQUE NOT NULL,
    phone_number TEXT NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'scout',
    age INTEGER
)`;

db.serialize(() => {
    db.run(sql, (err) => {
        if (err) {
            console.error(err.message);
        }
        console.log('Table created or already exists.');
    });
});

module.exports = db;

