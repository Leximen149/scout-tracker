const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
    validateFullName,
    validateCollegeId,
    validateCollegeEmail,
    normalizePhoneNumber,
    escapeCsvCell,
    validateWhatsappUrl,
} = require('../src/utils/validators');
const {
    signConfirmationToken,
    verifyConfirmationToken,
} = require('../src/utils/tokens');

function runUnitTests() {
    // Full name
    assert.strictEqual(validateFullName('  Ahmed   Ali  ').value, 'Ahmed Ali');
    assert.strictEqual(validateFullName('A').valid, false);

    // College ID
    assert.strictEqual(validateCollegeId('23100123').valid, true);
    assert.strictEqual(validateCollegeId('ab').valid, false);
    assert.strictEqual(validateCollegeId('231 001').valid, false);

    // College Email
    assert.strictEqual(validateCollegeEmail('Student@AIU.EDU.EG', 'aiu.edu.eg').value, 'student@aiu.edu.eg');
    assert.strictEqual(validateCollegeEmail('student@gmail.com', 'aiu.edu.eg').valid, false);
    assert.strictEqual(validateCollegeEmail('student@aiu.edu.eg', '[fill in the aiu email domain]').valid, false);

    // Phone normalization (Egypt +20 default)
    assert.strictEqual(normalizePhoneNumber('01012345678').value, '+201012345678');
    assert.strictEqual(normalizePhoneNumber('011 2345 6789').value, '+201123456789');
    assert.strictEqual(normalizePhoneNumber('00201234567890').value, '+201234567890');
    assert.strictEqual(normalizePhoneNumber('201512345678').value, '+201512345678');
    assert.strictEqual(normalizePhoneNumber('1012345678').value, '+201012345678');
    assert.strictEqual(normalizePhoneNumber('+201012345678').value, '+201012345678');
    assert.strictEqual(normalizePhoneNumber('01912345678').valid, false);
    assert.strictEqual(normalizePhoneNumber('12345').valid, false);
    assert.strictEqual(normalizePhoneNumber('+971501234567').value, '+971501234567');

    // CSV escaping
    assert.strictEqual(escapeCsvCell('+201012345678'), '"+201012345678"');
    assert.strictEqual(escapeCsvCell('=CMD()'), '"\'=CMD()"');
    assert.strictEqual(escapeCsvCell('Name, "Test"'), '"Name, ""Test"""');

    // WhatsApp group link (admin setting)
    assert.strictEqual(validateWhatsappUrl('').value, '');
    assert.strictEqual(validateWhatsappUrl('  https://chat.whatsapp.com/AbCdEf123456  ').value, 'https://chat.whatsapp.com/AbCdEf123456');
    assert.strictEqual(validateWhatsappUrl('https://wa.me/201012345678').valid, true);
    assert.strictEqual(validateWhatsappUrl('javascript:alert(1)').valid, false);
    assert.strictEqual(validateWhatsappUrl('http://chat.whatsapp.com/AbCdEf123456').valid, false);
    assert.strictEqual(validateWhatsappUrl('https://chat.whatsapp.com.evil.example/AbCdEf').valid, false);
    assert.strictEqual(validateWhatsappUrl('https://evil.example/chat.whatsapp.com').valid, false);
    assert.strictEqual(validateWhatsappUrl('https://chat.whatsapp.com/').valid, false);
    assert.strictEqual(validateWhatsappUrl('chat.whatsapp.com/AbCdEf123456').valid, false);
    assert.strictEqual(validateWhatsappUrl('https://chat.whatsapp.com/a b').valid, false);

    // Signed confirmation tokens
    const tok = signConfirmationToken(42);
    assert.strictEqual(verifyConfirmationToken(42, tok), true);
    assert.strictEqual(verifyConfirmationToken(43, tok), false);
    assert.strictEqual(verifyConfirmationToken(42, 'invalid'), false);
    assert.strictEqual(verifyConfirmationToken(42, signConfirmationToken(42, -1000)), false);

    // Static architecture checks: no SQL in routes
    const routesDir = path.join(__dirname, '../src/routes');
    for (const file of fs.readdirSync(routesDir)) {
        const content = fs.readFileSync(path.join(routesDir, file), 'utf8');
        assert.strictEqual(/\b(SELECT\s+[\w*,.\s]+\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i.test(content), false, `SQL found in route ${file}`);
        assert.strictEqual(/\.query\s*\(/.test(content), false, `Direct .query() found in route ${file}`);
    }

    // Static check: every HTML page uses the AIU Rovers emblem (and not the old logo),
    // and every image/stylesheet/script it references exists.
    const publicDir = path.join(__dirname, '../public');
    for (const file of fs.readdirSync(publicDir).filter((f) => f.endsWith('.html'))) {
        const html = fs.readFileSync(path.join(publicDir, file), 'utf8');
        assert.strictEqual(html.includes('/images/aiu-rovers-emblem.png'), true, `Missing AIU Rovers emblem in ${file}`);
        assert.strictEqual(html.includes('/images/aiu-logo.'), false, `Old AIU logo still referenced in ${file}`);
        assert.strictEqual(/<script>(?!<\/script>)/.test(html), false, `Inline script in ${file} would be blocked by CSP`);
        for (const [, ref] of html.matchAll(/(?:src|href)="(\/(?:images|css|js)\/[^"]+)"/g)) {
            assert.strictEqual(fs.existsSync(path.join(publicDir, ref)), true, `${file} references missing ${ref}`);
        }
    }
    const css = fs.readFileSync(path.join(publicDir, 'css/styles.css'), 'utf8');
    for (const [, ref] of css.matchAll(/url\("(\/images\/[^"]+)"\)/g)) {
        assert.strictEqual(fs.existsSync(path.join(publicDir, ref)), true, `styles.css references missing ${ref}`);
    }

    // Neon/managed Postgres: sslmode=require is made explicit as verify-full
    const { normalizeConnectionString } = require('../src/db/pool');
    assert.strictEqual(
        normalizeConnectionString('postgresql://u:p@h/db?sslmode=require&channel_binding=require'),
        'postgresql://u:p@h/db?sslmode=verify-full&channel_binding=require'
    );
    assert.strictEqual(normalizeConnectionString('postgres://u:p@localhost/db'), 'postgres://u:p@localhost/db');
    assert.strictEqual(normalizeConnectionString('postgres://h/db?a=1&sslmode=disable'), 'postgres://h/db?a=1&sslmode=disable');

    // Static routes must be registered before '/:id' or Express would treat them as an ID
    const scoutsRoutes = fs.readFileSync(path.join(__dirname, '../src/routes/adminScoutsRoutes.js'), 'utf8');
    for (const route of ["'/stats'", "'/export'", "'/mark-invited'"]) {
        assert.ok(scoutsRoutes.indexOf(route) < scoutsRoutes.indexOf("'/:id'"), `${route} must come before '/:id'`);
    }

    console.log('All unit and static architecture tests passed.');
}

runUnitTests();
