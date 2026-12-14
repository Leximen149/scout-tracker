const bcrypt = require('bcryptjs');
const config = require('./config');
const { runMigrations } = require('./db/migrate');
const ranksRepository = require('./repositories/ranksRepository');
const adminsRepository = require('./repositories/adminsRepository');

async function bootstrapDatabase() {
    const applied = await runMigrations();
    if (applied.length > 0) {
        console.log(`Applied migrations: ${applied.join(', ')}`);
    }

    await ranksRepository.ensureDefaultRank();

    const adminCount = await adminsRepository.countAdmins();
    if (adminCount === 0) {
        if (config.adminEmail && config.adminPassword) {
            const passwordHash = await bcrypt.hash(config.adminPassword, 12);
            await adminsRepository.createAdmin({
                full_name: config.adminFullName || 'AIU Scouts Admin',
                email: config.adminEmail,
                password_hash: passwordHash,
                must_change_password: false,
            });
            console.log('Initial admin account created from environment variables.');
        } else {
            console.warn(
                'Warning: admins table is empty and ADMIN_EMAIL or ADMIN_PASSWORD is not set.'
            );
        }
    }
}

module.exports = { bootstrapDatabase };
