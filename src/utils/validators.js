function cleanString(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function validateFullName(value) {
    const cleaned = cleanString(value).replace(/\s+/g, ' ');
    if (cleaned.length < 2) {
        return { valid: false, error: 'Full name must be at least 2 characters.' };
    }
    if (cleaned.length > 120) {
        return { valid: false, error: 'Full name must be 120 characters or fewer.' };
    }
    return { valid: true, value: cleaned };
}

function validateCollegeId(value) {
    const cleaned = cleanString(value);
    if (!cleaned) {
        return { valid: false, error: 'College ID is required.' };
    }
    if (cleaned.length < 3 || cleaned.length > 40) {
        return { valid: false, error: 'College ID must be between 3 and 40 characters.' };
    }
    if (!/^[A-Za-z0-9_-]+$/.test(cleaned)) {
        return { valid: false, error: 'College ID may only contain letters, numbers, hyphens, and underscores.' };
    }
    return { valid: true, value: cleaned };
}

function validateCollegeEmail(value, allowedDomain) {
    const cleaned = cleanString(value).toLowerCase();
    if (!cleaned) {
        return { valid: false, error: 'College email is required.' };
    }
    if (cleaned.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
        return { valid: false, error: 'Please enter a valid college email address.' };
    }
    if (!allowedDomain || allowedDomain.includes('[')) {
        return {
            valid: false,
            error: 'Allowed university email domain is not configured yet. Please contact the scouts admins.',
        };
    }
    if (!cleaned.endsWith(`@${allowedDomain}`)) {
        return {
            valid: false,
            error: `College email must end with @${allowedDomain}.`,
        };
    }
    return { valid: true, value: cleaned };
}

function validateEmail(value) {
    const cleaned = cleanString(value).toLowerCase();
    if (!cleaned || cleaned.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
        return { valid: false, error: 'Please enter a valid email address.' };
    }
    return { valid: true, value: cleaned };
}

function normalizePhoneNumber(value) {
    let raw = cleanString(value).replace(/[\s().-]+/g, '');
    if (!raw) {
        return { valid: false, error: 'Phone number is required.' };
    }

    if (raw.startsWith('00')) {
        raw = `+${raw.slice(2)}`;
    } else if (/^0(10|11|12|15)\d{8}$/.test(raw)) {
        raw = `+20${raw.slice(1)}`;
    } else if (/^0[2-9]\d{7,8}$/.test(raw)) {
        raw = `+20${raw.slice(1)}`;
    } else if (/^(10|11|12|15)\d{8}$/.test(raw)) {
        raw = `+20${raw}`;
    } else if (/^20(10|11|12|15)\d{8}$/.test(raw)) {
        raw = `+${raw}`;
    } else if (/^20[2-9]\d{7,8}$/.test(raw)) {
        raw = `+${raw}`;
    }

    if (raw.startsWith('+20')) {
        const isEgyptianMobile = /^\+20(10|11|12|15)\d{8}$/.test(raw);
        const isEgyptianLandline = /^\+20[2-9]\d{7,8}$/.test(raw);
        if (!isEgyptianMobile && !isEgyptianLandline) {
            return {
                valid: false,
                error: 'Please enter a valid Egyptian phone number (e.g. 01012345678 or +201012345678).',
            };
        }
        return { valid: true, value: raw };
    }

    if (/^\+[1-9]\d{7,14}$/.test(raw)) {
        return { valid: true, value: raw };
    }

    return {
        valid: false,
        error: 'Please enter a valid phone number (e.g. 01012345678 or +201012345678).',
    };
}

function escapeCsvCell(value) {
    let str = value === null || value === undefined ? '' : String(value);
    if (/^[=@\t\r]/.test(str) || (/^[+-]/.test(str) && !/^\+\d+$/.test(str))) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
}

module.exports = {
    cleanString,
    validateFullName,
    validateCollegeId,
    validateCollegeEmail,
    validateEmail,
    normalizePhoneNumber,
    escapeCsvCell,
};
