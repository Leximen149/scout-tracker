const express = require('express');
const config = require('../config');
const settingsRepository = require('../repositories/settingsRepository');
const { requireAdmin, requirePasswordChanged } = require('../middleware/auth');
const { validateWhatsappUrl } = require('../utils/validators');
const { SETTING_KEY, getWhatsappLinkInfo } = require('../services/whatsappLink');

const router = express.Router();

router.use(requireAdmin, requirePasswordChanged);

function withDefault(info) {
    return { ...info, environmentDefault: config.whatsappGroupInviteUrl || '' };
}

router.get('/whatsapp', async (req, res) => {
    try {
        res.json({ whatsapp: withDefault(await getWhatsappLinkInfo()) });
    } catch (err) {
        console.error('Failed to load WhatsApp setting:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not load the WhatsApp link.' });
    }
});

router.put('/whatsapp', async (req, res) => {
    const check = validateWhatsappUrl(req.body && req.body.url);
    if (!check.valid) {
        return res.status(400).json({ error: check.error });
    }

    try {
        await settingsRepository.set(SETTING_KEY, check.value, req.admin.id);
        res.json({ whatsapp: withDefault(await getWhatsappLinkInfo()) });
    } catch (err) {
        console.error('Failed to save WhatsApp setting:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not save the WhatsApp link.' });
    }
});

// Go back to the WHATSAPP_GROUP_INVITE_URL environment variable
router.delete('/whatsapp', async (req, res) => {
    try {
        await settingsRepository.remove(SETTING_KEY);
        res.json({ whatsapp: withDefault(await getWhatsappLinkInfo()) });
    } catch (err) {
        console.error('Failed to reset WhatsApp setting:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not reset the WhatsApp link.' });
    }
});

module.exports = router;
