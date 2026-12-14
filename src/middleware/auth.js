const adminsRepository = require('../repositories/adminsRepository');

async function loadSessionAdmin(req) {
    if (!req.session || !req.session.adminId) {
        return null;
    }
    const admin = await adminsRepository.findById(req.session.adminId);
    if (!admin) {
        return null;
    }
    return admin;
}

async function requireAdmin(req, res, next) {
    try {
        const admin = await loadSessionAdmin(req);
        if (!admin) {
            if (req.session) {
                req.session.destroy(() => {});
            }
            return res.status(401).json({ error: 'Authentication required.' });
        }

        req.admin = admin;
        req.session.mustChangePassword = admin.must_change_password;
        next();
    } catch (err) {
        next(err);
    }
}

function requirePasswordChanged(req, res, next) {
    if (req.admin && req.admin.must_change_password) {
        return res.status(403).json({
            error: 'You must change your temporary password before accessing admin data.',
            code: 'MUST_CHANGE_PASSWORD',
        });
    }
    next();
}

async function requireAdminPage(req, res, next) {
    try {
        const admin = await loadSessionAdmin(req);
        if (!admin) {
            return res.redirect('/login.html');
        }
        req.admin = admin;
        next();
    } catch (err) {
        next(err);
    }
}

module.exports = {
    requireAdmin,
    requirePasswordChanged,
    requireAdminPage,
};
