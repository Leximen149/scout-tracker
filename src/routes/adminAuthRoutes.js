const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const adminsRepository = require('../repositories/adminsRepository');
const { requireAdmin } = require('../middleware/auth');
const { validateEmail, cleanString } = require('../utils/validators');
const { getWhatsappInviteUrl } = require('../services/whatsappLink');

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
});

const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO6zV5eR4jX2x9H7xL4lF4F1N3mX6nL9u';

router.post('/login', loginLimiter, async (req, res) => {
    const body = req.body || {};
    const emailCheck = validateEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!emailCheck.valid || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }

    try {
        const admin = await adminsRepository.findAuthByEmail(emailCheck.value);
        const hashToCheck = admin ? admin.password_hash : DUMMY_HASH;
        const matches = await bcrypt.compare(password, hashToCheck);

        if (!admin || !matches) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        req.session.regenerate((regenErr) => {
            if (regenErr) {
                console.error('Session regeneration failed.');
                return res.status(500).json({ error: 'Could not start session.' });
            }

            req.session.adminId = admin.id;
            req.session.mustChangePassword = admin.must_change_password;

            req.session.save((saveErr) => {
                if (saveErr) {
                    console.error('Session save failed.');
                    return res.status(500).json({ error: 'Could not save session.' });
                }

                return res.json({
                    admin: {
                        id: admin.id,
                        full_name: admin.full_name,
                        email: admin.email,
                        must_change_password: admin.must_change_password,
                    },
                });
            });
        });
    } catch (err) {
        console.error('Admin login error:', err.code || 'INTERNAL_ERROR');
        return res.status(500).json({ error: 'Login failed. Please try again.' });
    }
});

router.post('/logout', (req, res) => {
    if (!req.session) {
        return res.json({ ok: true });
    }
    req.session.destroy(() => {
        res.clearCookie('connect.sid');
        res.json({ ok: true });
    });
});

router.get('/me', requireAdmin, async (req, res) => {
    const whatsappGroupInviteUrl = await getWhatsappInviteUrl().catch(() => config.whatsappGroupInviteUrl);
    res.json({
        admin: {
            id: req.admin.id,
            full_name: req.admin.full_name,
            email: req.admin.email,
            must_change_password: req.admin.must_change_password,
        },
        whatsappGroupInviteUrl: whatsappGroupInviteUrl || '',
    });
});

router.post('/change-password', requireAdmin, async (req, res) => {
    const body = req.body || {};
    const currentPassword = typeof body.current_password === 'string' ? body.current_password : '';
    const newPassword = cleanString(body.new_password);

    if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Current password and new password are required.' });
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    }

    if (currentPassword === newPassword) {
        return res.status(400).json({ error: 'New password must be different from your current password.' });
    }

    try {
        const authAdmin = await adminsRepository.findAuthById(req.admin.id);
        if (!authAdmin) {
            return res.status(401).json({ error: 'Admin account not found.' });
        }

        const matches = await bcrypt.compare(currentPassword, authAdmin.password_hash);
        if (!matches) {
            return res.status(400).json({ error: 'Current password is incorrect.' });
        }

        const newHash = await bcrypt.hash(newPassword, 12);
        const updated = await adminsRepository.updatePassword(req.admin.id, newHash, false);
        req.session.mustChangePassword = false;

        return res.json({ ok: true, admin: updated });
    } catch (err) {
        console.error('Change password error:', err.code || 'INTERNAL_ERROR');
        return res.status(500).json({ error: 'Could not update password.' });
    }
});

module.exports = router;
