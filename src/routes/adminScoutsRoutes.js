const express = require('express');
const config = require('../config');
const scoutsRepository = require('../repositories/scoutsRepository');
const ranksRepository = require('../repositories/ranksRepository');
const { requireAdmin, requirePasswordChanged } = require('../middleware/auth');
const {
    validateFullName,
    validateCollegeId,
    validateCollegeEmail,
    normalizePhoneNumber,
    escapeCsvCell,
} = require('../utils/validators');

const router = express.Router();

router.use(requireAdmin, requirePasswordChanged);

const VALID_WHATSAPP_STATUSES = new Set(['not_invited', 'invited']);

router.get('/', async (req, res) => {
    try {
        const search = typeof req.query.search === 'string' ? req.query.search : '';
        const scouts = await scoutsRepository.findAll({ search });
        res.json({ scouts });
    } catch (err) {
        console.error('Failed to list scouts:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not load scouts.' });
    }
});

router.get('/stats', async (req, res) => {
    try {
        const stats = await scoutsRepository.getStats();
        res.json({ stats });
    } catch (err) {
        console.error('Failed to load scout stats:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not load stats.' });
    }
});

router.get('/export', async (req, res) => {
    try {
        const search = typeof req.query.search === 'string' ? req.query.search : '';
        const scouts = await scoutsRepository.findAll({ search });

        const headers = [
            'ID',
            'Full Name',
            'College ID',
            'College Email',
            'Phone Number',
            'Rank',
            'WhatsApp Status',
            'Created At',
        ];

        const lines = [headers.map(escapeCsvCell).join(',')];
        for (const s of scouts) {
            lines.push(
                [
                    s.id,
                    s.full_name,
                    s.college_id,
                    s.college_email,
                    s.phone_number,
                    s.rank_name,
                    s.whatsapp_status,
                    s.created_at instanceof Date ? s.created_at.toISOString() : s.created_at,
                ]
                    .map(escapeCsvCell)
                    .join(',')
            );
        }

        const csv = '\uFEFF' + lines.join('\r\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="aiu-scouts.csv"');
        res.send(csv);
    } catch (err) {
        console.error('Failed to export scouts:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not export CSV.' });
    }
});

router.post('/mark-invited', async (req, res) => {
    const rawIds = req.body && Array.isArray(req.body.ids) ? req.body.ids : [];
    const ids = [...new Set(rawIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))];

    if (ids.length === 0) {
        return res.status(400).json({ error: 'Please select at least one scout.' });
    }

    try {
        const updated = await scoutsRepository.markWhatsappInvited(ids);
        res.json({ updatedCount: updated.length, updated });
    } catch (err) {
        console.error('Failed to mark scouts invited:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not update WhatsApp status.' });
    }
});

router.get('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid scout ID.' });
    }

    try {
        const scout = await scoutsRepository.findById(id);
        if (!scout) {
            return res.status(404).json({ error: 'Scout not found.' });
        }
        res.json({ scout });
    } catch (err) {
        console.error('Failed to fetch scout:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not load scout.' });
    }
});

router.put('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid scout ID.' });
    }

    const body = req.body || {};

    const nameCheck = validateFullName(body.full_name);
    if (!nameCheck.valid) {
        return res.status(400).json({ error: nameCheck.error });
    }

    const collegeIdCheck = validateCollegeId(body.college_id);
    if (!collegeIdCheck.valid) {
        return res.status(400).json({ error: collegeIdCheck.error });
    }

    const emailCheck = validateCollegeEmail(body.college_email, config.allowedEmailDomain);
    if (!emailCheck.valid) {
        return res.status(400).json({ error: emailCheck.error });
    }

    const phoneCheck = normalizePhoneNumber(body.phone_number);
    if (!phoneCheck.valid) {
        return res.status(400).json({ error: phoneCheck.error });
    }

    const rankId = Number(body.rank_id);
    if (!Number.isInteger(rankId) || rankId <= 0) {
        return res.status(400).json({ error: 'Valid rank is required.' });
    }

    const whatsappStatus = VALID_WHATSAPP_STATUSES.has(body.whatsapp_status)
        ? body.whatsapp_status
        : 'not_invited';

    try {
        const rank = await ranksRepository.findById(rankId);
        if (!rank) {
            return res.status(400).json({ error: 'Selected rank does not exist.' });
        }

        const updated = await scoutsRepository.updateScout(id, {
            full_name: nameCheck.value,
            college_id: collegeIdCheck.value,
            college_email: emailCheck.value,
            phone_number: phoneCheck.value,
            rank_id: rankId,
            whatsapp_status: whatsappStatus,
        });

        if (!updated) {
            return res.status(404).json({ error: 'Scout not found.' });
        }

        return res.json({ scout: updated });
    } catch (err) {
        if (err.code === '23505') {
            if (err.constraint && err.constraint.includes('college_id')) {
                return res.status(409).json({ error: 'This college ID belongs to another scout.' });
            }
            if (err.constraint && err.constraint.includes('college_email')) {
                return res.status(409).json({ error: 'This college email belongs to another scout.' });
            }
            return res.status(409).json({ error: 'Duplicate scout details.' });
        }

        console.error('Failed to update scout:', err.code || 'INTERNAL_ERROR');
        return res.status(500).json({ error: 'Could not update scout.' });
    }
});

router.patch('/:id/rank', async (req, res) => {
    const id = Number(req.params.id);
    const rankId = Number(req.body && req.body.rank_id);

    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(rankId) || rankId <= 0) {
        return res.status(400).json({ error: 'Valid scout ID and rank ID are required.' });
    }

    try {
        const rank = await ranksRepository.findById(rankId);
        if (!rank) {
            return res.status(400).json({ error: 'Selected rank does not exist.' });
        }

        const scout = await scoutsRepository.updateRank(id, rankId);
        if (!scout) {
            return res.status(404).json({ error: 'Scout not found.' });
        }

        return res.json({ scout });
    } catch (err) {
        console.error('Failed to update scout rank:', err.code || 'INTERNAL_ERROR');
        return res.status(500).json({ error: 'Could not update rank.' });
    }
});

router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid scout ID.' });
    }

    try {
        const deleted = await scoutsRepository.deleteById(id);
        if (!deleted) {
            return res.status(404).json({ error: 'Scout not found.' });
        }
        return res.json({ ok: true });
    } catch (err) {
        console.error('Failed to delete scout:', err.code || 'INTERNAL_ERROR');
        return res.status(500).json({ error: 'Could not delete scout.' });
    }
});

module.exports = router;
