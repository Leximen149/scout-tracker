require('dotenv').config();

const rawDomain = (process.env.ALLOWED_EMAIL_DOMAIN || '[FILL IN THE AIU EMAIL DOMAIN]').trim();
const allowedEmailDomain = rawDomain.replace(/^@+/, '').toLowerCase();

module.exports = {
    port: Number(process.env.PORT) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    isProd: process.env.NODE_ENV === 'production',
    databaseUrl: (process.env.DATABASE_URL || '').trim(),
    databaseSsl: String(process.env.DATABASE_SSL || '').toLowerCase() === 'true',
    sessionSecret: (process.env.SESSION_SECRET || '').trim(),
    adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    adminPassword: process.env.ADMIN_PASSWORD || '',
    adminFullName: (process.env.ADMIN_FULL_NAME || 'AIU Scouts Admin').trim(),
    allowedEmailDomain,
    whatsappGroupInviteUrl: (process.env.WHATSAPP_GROUP_INVITE_URL || '').trim(),
};
