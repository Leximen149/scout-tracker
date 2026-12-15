// The WhatsApp group link shown to new scouts and used in admin invites.
// An admin can set it from the portal (stored in app_settings); until then the
// WHATSAPP_GROUP_INVITE_URL environment variable is used as the default.
const config = require('../config');
const settingsRepository = require('../repositories/settingsRepository');

const SETTING_KEY = 'whatsapp_group_invite_url';

async function getWhatsappLinkInfo() {
    const row = await settingsRepository.get(SETTING_KEY);
    if (row) {
        return {
            url: row.value,
            source: 'admin',
            updatedAt: row.updated_at,
            updatedBy: row.updated_by_name || null,
        };
    }
    return { url: config.whatsappGroupInviteUrl || '', source: 'environment', updatedAt: null, updatedBy: null };
}

async function getWhatsappInviteUrl() {
    return (await getWhatsappLinkInfo()).url;
}

module.exports = {
    SETTING_KEY,
    getWhatsappLinkInfo,
    getWhatsappInviteUrl,
};
