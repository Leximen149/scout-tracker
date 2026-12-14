const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const adminsRepository = require('../repositories/adminsRepository');
const { requireAdmin, requirePasswordChanged } = require('../middleware/auth');
const { validateFullName, validateEmail } = require('../utils/validators');

const router = express.Router();

router.use(requireAdmin, requirePasswordChanged);

function generateTemporaryPassword(length = 12) {
    const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
    const bytes = crypto.randomBytes(length);
    let result = '';
    for (let i = 0; i < length; i++) {
        result += charset[bytes[i] % charset.length];
    }
    return result;
}

router.get('/', async (req, res) => {
    try {
        const admins = await adminsRepository.findAll();
        res.json({ admins, currentAdminId: req.admin.id });
    } catch (err) {
        console.error('Failed to load admins:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not load admins.' });
    }
});

router.post('/', async (req, res) => {
    const body = req.body || {};

    const nameCheck = validateFullName(body.full_name);
    if (!nameCheck.valid) {
        return res.status(400).json({ error: nameCheck.error });
    }

    const emailCheck = validateEmail(body.email);
    if (!emailCheck.valid) {
        return res.status(400).json({ error: emailCheck.error });
    }

    try {
        const temporaryPassword = generateTemporaryPassword(12);
        const passwordHash = await bcrypt.hash(temporaryPassword, 12);

        const admin = await adminsRepository.createAdmin({
            full_name: nameCheck.value,
            email: emailCheck.value,
            password_hash: passwordHash,
            must_change_password: true,
        });

        res.status(201).json({
            admin,
            temporaryPassword,
        });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'An admin with this email already exists.' });
        }
        console.error('Failed to create admin:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not create admin.' });
    }
});

router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid admin ID.' });
    }

    try {
        const deleted = await adminsRepository.deleteById(id, req.admin.id);
        if (!deleted) {
            return res.status(404).json({ error: 'Admin not found.' });
        }
        res.json({ ok: true });
    } catch (err) {
        if (err.code === 'CANNOT_DELETE_SELF') {
            return res.status(400).json({ error: err.message });
        }
        if (err.code === 'LAST_ADMIN') {
            return res.status(409).json({ error: err.message });
        }
        console.error('Failed to delete admin:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not delete admin.' });
    }
});

module.exports = router;
