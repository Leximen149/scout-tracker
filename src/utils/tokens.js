const crypto = require('crypto');
const config = require('../config');

const fallbackSecret = crypto.randomBytes(32).toString('hex');

function getSigningSecret() {
    return config.sessionSecret || fallbackSecret;
}

function signConfirmationToken(scoutId, ttlMs = 24 * 60 * 60 * 1000) {
    const exp = Date.now() + ttlMs;
    const payload = `${scoutId}.${exp}`;
    const sig = crypto
        .createHmac('sha256', getSigningSecret())
        .update(payload)
        .digest('hex');
    return `${exp}.${sig}`;
}

function verifyConfirmationToken(scoutId, token) {
    if (typeof token !== 'string' || !Number.isInteger(scoutId) || scoutId <= 0) {
        return false;
    }

    const parts = token.split('.');
    if (parts.length !== 2) {
        return false;
    }

    const exp = Number(parts[0]);
    const sig = parts[1];
    if (!Number.isFinite(exp) || exp < Date.now() || !/^[0-9a-f]{64}$/i.test(sig)) {
        return false;
    }

    const payload = `${scoutId}.${exp}`;
    const expected = crypto
        .createHmac('sha256', getSigningSecret())
        .update(payload)
        .digest('hex');

    const sigBuf = Buffer.from(sig, 'hex');
    const expectedBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length !== expectedBuf.length) {
        return false;
    }

    return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

module.exports = {
    signConfirmationToken,
    verifyConfirmationToken,
};
