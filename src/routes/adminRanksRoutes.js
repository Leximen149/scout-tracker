const express = require('express');
const ranksRepository = require('../repositories/ranksRepository');
const { requireAdmin, requirePasswordChanged } = require('../middleware/auth');
const { cleanString } = require('../utils/validators');

const router = express.Router();

router.use(requireAdmin, requirePasswordChanged);

function validateRankName(value) {
    const cleaned = cleanString(value).replace(/\s+/g, ' ');
    if (cleaned.length < 2 || cleaned.length > 60) {
        return { valid: false, error: 'Rank name must be between 2 and 60 characters.' };
    }
    return { valid: true, value: cleaned };
}

router.get('/', async (req, res) => {
    try {
        const ranks = await ranksRepository.findAllWithCounts();
        res.json({ ranks });
    } catch (err) {
        console.error('Failed to load ranks:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not load ranks.' });
    }
});

router.post('/', async (req, res) => {
    const nameCheck = validateRankName(req.body && req.body.name);
    if (!nameCheck.valid) {
        return res.status(400).json({ error: nameCheck.error });
    }

    try {
        const rank = await ranksRepository.create(nameCheck.value);
        res.status(201).json({ rank });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'A rank with this name already exists.' });
        }
        console.error('Failed to create rank:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not create rank.' });
    }
});

router.put('/reorder', async (req, res) => {
    const rawIds = req.body && Array.isArray(req.body.orderedIds) ? req.body.orderedIds : [];
    const orderedIds = rawIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);

    if (orderedIds.length === 0 || new Set(orderedIds).size !== orderedIds.length) {
        return res.status(400).json({ error: 'A unique list of rank IDs is required.' });
    }

    try {
        const ranks = await ranksRepository.reorder(orderedIds);
        res.json({ ranks });
    } catch (err) {
        console.error('Failed to reorder ranks:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not reorder ranks.' });
    }
});

router.put('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid rank ID.' });
    }

    const nameCheck = validateRankName(req.body && req.body.name);
    if (!nameCheck.valid) {
        return res.status(400).json({ error: nameCheck.error });
    }

    try {
        const rank = await ranksRepository.rename(id, nameCheck.value);
        if (!rank) {
            return res.status(404).json({ error: 'Rank not found.' });
        }
        res.json({ rank });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'A rank with this name already exists.' });
        }
        console.error('Failed to rename rank:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not rename rank.' });
    }
});

router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid rank ID.' });
    }

    try {
        const deleted = await ranksRepository.deleteById(id);
        if (!deleted) {
            return res.status(404).json({ error: 'Rank not found.' });
        }
        res.json({ ok: true });
    } catch (err) {
        if (err.code === 'RANK_IN_USE' || err.code === 'LAST_RANK') {
            return res.status(409).json({ error: err.message });
        }
        console.error('Failed to delete rank:', err.code || 'INTERNAL_ERROR');
        res.status(500).json({ error: 'Could not delete rank.' });
    }
});

module.exports = router;
