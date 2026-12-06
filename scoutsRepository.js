const db = require('./database');

function createScout({ full_name, college_id, national_id, phone_number, password }) {
    return new Promise((resolve, reject) => {
        const sql = `INSERT INTO scouts (full_name, college_id, national_id, phone_number, password)
                     VALUES (?, ?, ?, ?, ?)`;

        db.run(sql, [full_name, college_id, national_id, phone_number, password], function (err) {
            if (err) {
                return reject(err);
            }
            resolve(this.lastID);
        });
    });
}

module.exports = { createScout };