const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const healthRepository = require('../repositories/healthRepository');
const ranksRepository = require('../repositories/ranksRepository');
const scoutsRepository = require('../repositories/scoutsRepository');
const {
    validateFullName,
    validateCollegeId,
    validateCollegeEmail,
    normalizePhoneNumber,
} = require('../utils/validators');
const { signConfirmationToken, verifyConfirmationToken } = require('../utils/tokens');
const { getWhatsappInviteUrl } = require('../services/whatsappLink');

const router = express.Router();

const signupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many signup attempts. Please try again in 15 minutes.' },
});

router.get('/health', async (req, res) => {
    try {
        await healthRepository.checkConnection();
        res.json({ status: 'ok', database: 'connected' });
    } catch (err) {
        console.error('Health check failed:', err.message);
        res.status(503).json({ status: 'error', database: 'disconnected' });
    }
});

router.get('/public-config', (req, res) => {
    res.json({
        allowedEmailDomain: config.allowedEmailDomain,
    });
});

router.post('/signup', signupLimiter, async (req, res) => {
    const body = req.body || {};

    const nameCheck = validateFullName(body.full_name);
    if (!nameCheck.valid) {
        return res.status(400).json({ error: nameCheck.error, field: 'full_name' });
    }

    const collegeIdCheck = validateCollegeId(body.college_id);
    if (!collegeIdCheck.valid) {
        return res.status(400).json({ error: collegeIdCheck.error, field: 'college_id' });
    }

    const emailCheck = validateCollegeEmail(body.college_email, config.allowedEmailDomain);
    if (!emailCheck.valid) {
        return res.status(400).json({ error: emailCheck.error, field: 'college_email' });
    }

    const phoneCheck = normalizePhoneNumber(body.phone_number);
    if (!phoneCheck.valid) {
        return res.status(400).json({ error: phoneCheck.error, field: 'phone_number' });
    }

    try {
        const defaultRank = await ranksRepository.findDefaultRank();
        if (!defaultRank) {
            return res.status(500).json({ error: 'Default scout rank is not configured.' });
        }

        const scout = await scoutsRepository.createScout({
            full_name: nameCheck.value,
            college_id: collegeIdCheck.value,
            college_email: emailCheck.value,
            phone_number: phoneCheck.value,
            rank_id: defaultRank.id,
        });

        // The scout is already saved; a settings lookup failure must not turn
        // a successful registration into an error.
        const whatsappGroupInviteUrl = await getWhatsappInviteUrl().catch(() => config.whatsappGroupInviteUrl);

        return res.status(201).json({
            id: scout.id,
            fullName: scout.full_name,
            whatsappGroupInviteUrl: whatsappGroupInviteUrl || null,
            confirmationToken: signConfirmationToken(scout.id),
        });
    } catch (err) {
        if (err.code === '23505') {
            if (err.constraint && err.constraint.includes('college_id')) {
                return res.status(409).json({
                    error: 'This college ID is already registered.',
                    field: 'college_id',
                });
            }
            if (err.constraint && err.constraint.includes('college_email')) {
                return res.status(409).json({
                    error: 'This college email is already registered.',
                    field: 'college_email',
                });
            }
            return res.status(409).json({ error: 'A scout with these details is already registered.' });
        }

        console.error('Signup failed:', err.code || 'INTERNAL_ERROR');
        return res.status(500).json({ error: 'Something went wrong. Please try again.' });
    }
});

router.post('/signup/joined-whatsapp', async (req, res) => {
    const body = req.body || {};
    const id = Number(body.id);
    const token = body.token;

    if (!Number.isInteger(id) || id <= 0 || !verifyConfirmationToken(id, token)) {
        return res.status(403).json({ error: 'Invalid or expired confirmation token.' });
    }

    try {
        await scoutsRepository.markWhatsappInvited([id]);
        return res.json({ ok: true });
    } catch (err) {
        console.error('Failed to mark WhatsApp join:', err.code || 'INTERNAL_ERROR');
        return res.status(500).json({ error: 'Could not update status.' });
    }
});

module.exports = router;
