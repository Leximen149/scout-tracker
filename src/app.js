const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');
const config = require('./config');
const { getPool } = require('./db/pool');
const { requireAdminPage } = require('./middleware/auth');
const publicRoutes = require('./routes/publicRoutes');
const adminAuthRoutes = require('./routes/adminAuthRoutes');
const adminScoutsRoutes = require('./routes/adminScoutsRoutes');
const adminRanksRoutes = require('./routes/adminRanksRoutes');
const adminAdminsRoutes = require('./routes/adminAdminsRoutes');
const adminSettingsRoutes = require('./routes/adminSettingsRoutes');

const PgSession = connectPgSimple(session);

function createApp(options = {}) {
    const app = express();
    const publicDir = path.join(__dirname, '../public');

    app.set('trust proxy', 1);

    const cspDirectives = helmet.contentSecurityPolicy.getDefaultDirectives();
    cspDirectives['upgrade-insecure-requests'] = null;

    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: cspDirectives,
            },
        })
    );

    app.use(express.json({ limit: '100kb' }));

    let sessionSecret = config.sessionSecret;
    if (!sessionSecret) {
        if (config.isProd) {
            throw new Error('SESSION_SECRET environment variable is required in production.');
        }
        sessionSecret = crypto.randomBytes(32).toString('hex');
    }

    const sessionStore =
        options.sessionStore ||
        new PgSession({
            pool: getPool(),
            tableName: 'session',
            createTableIfMissing: false,
        });

    app.use(
        session({
            store: sessionStore,
            secret: sessionSecret,
            resave: false,
            saveUninitialized: false,
            cookie: {
                httpOnly: true,
                sameSite: 'lax',
                secure: config.isProd,
                maxAge: 1000 * 60 * 60 * 8,
            },
        })
    );

    // Public pages
    app.get(['/', '/signup', '/signup.html'], (req, res) => {
        res.sendFile(path.join(publicDir, 'signup.html'));
    });

    app.get(['/confirmation', '/confirmation.html'], (req, res) => {
        res.sendFile(path.join(publicDir, 'confirmation.html'));
    });

    app.get(['/login', '/login.html'], (req, res) => {
        res.sendFile(path.join(publicDir, 'login.html'));
    });

    // Protected admin pages
    app.get(['/admin', '/admin.html', '/admin/scouts'], requireAdminPage, (req, res) => {
        res.sendFile(path.join(publicDir, 'admin.html'));
    });

    app.get(['/admin/ranks', '/ranks.html'], requireAdminPage, (req, res) => {
        res.sendFile(path.join(publicDir, 'ranks.html'));
    });

    app.get(['/admin/admins', '/admins.html'], requireAdminPage, (req, res) => {
        res.sendFile(path.join(publicDir, 'admins.html'));
    });

    app.get(['/admin/settings', '/settings.html'], requireAdminPage, (req, res) => {
        res.sendFile(path.join(publicDir, 'settings.html'));
    });

    app.use(express.static(publicDir, { index: false }));

    // API routes
    app.use('/api', publicRoutes);
    app.use('/api/admin', adminAuthRoutes);
    app.use('/api/admin/scouts', adminScoutsRoutes);
    app.use('/api/admin/ranks', adminRanksRoutes);
    app.use('/api/admin/admins', adminAdminsRoutes);
    app.use('/api/admin/settings', adminSettingsRoutes);

    app.use('/api', (req, res) => {
        res.status(404).json({ error: 'API endpoint not found.' });
    });

    app.use((req, res) => {
        res.status(404).sendFile(path.join(publicDir, 'signup.html'));
    });

    app.use((err, req, res, _next) => {
        console.error('Unhandled server error:', err.code || 'INTERNAL_ERROR');
        if (req.path.startsWith('/api')) {
            return res.status(500).json({ error: 'Internal server error.' });
        }
        res.status(500).send('Internal server error.');
    });

    return app;
}

module.exports = { createApp };
