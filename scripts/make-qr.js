// Generates the registration QR code with the AIU Rovers emblem in the middle.
//
//   npm run qr -- https://your-site.vercel.app/
//
// Writes public/images/register-qr.svg (vector, sharp at any print size) and,
// when the optional `sharp` package is installed, public/images/register-qr.png.
// Error correction level H lets the code still scan with the emblem covering
// its centre.
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

const url = process.argv[2];
if (!url || !/^https:\/\/[^\s]+$/.test(url)) {
    console.error('Usage: npm run qr -- https://your-site.vercel.app/');
    process.exit(1);
}

const imagesDir = path.join(__dirname, '../public/images');
const NAVY = '#0b1f4b';

async function main() {
    const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
    const n = qr.modules.size;
    const margin = 4; // quiet zone required by scanners
    const cell = 10;
    const size = (n + margin * 2) * cell;

    // Leave the centre ~22% of the code free for the emblem
    const logoModules = Math.floor(n * 0.22) | 1;
    const logoStart = Math.floor((n - logoModules) / 2);
    const inLogo = (r, c) =>
        r >= logoStart - 1 && r < logoStart + logoModules + 1 &&
        c >= logoStart - 1 && c < logoStart + logoModules + 1;

    // Finder patterns (the three big corner squares) are drawn as solid shapes.
    // Keep their corners square: rounded corners break some scanners (e.g. jsQR).
    const finders = [[0, 0], [0, n - 7], [n - 7, 0]];
    const inFinder = (r, c) => finders.some(([fr, fc]) => r >= fr && r < fr + 7 && c >= fc && c < fc + 7);

    let modules = '';
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (!qr.modules.get(r, c) || inLogo(r, c) || inFinder(r, c)) continue;
            const x = (c + margin) * cell;
            const y = (r + margin) * cell;
            modules += `<rect x="${x}" y="${y}" width="${cell + 0.5}" height="${cell + 0.5}"/>`;
        }
    }

    let finderShapes = '';
    for (const [fr, fc] of finders) {
        const x = (fc + margin) * cell;
        const y = (fr + margin) * cell;
        finderShapes +=
            `<rect x="${x + cell / 2}" y="${y + cell / 2}" width="${cell * 6}" height="${cell * 6}" fill="none" stroke="${NAVY}" stroke-width="${cell}"/>` +
            `<rect x="${x + cell * 2}" y="${y + cell * 2}" width="${cell * 3}" height="${cell * 3}" fill="${NAVY}"/>`;
    }

    const emblem = fs.readFileSync(path.join(imagesDir, 'aiu-rovers-emblem.png')).toString('base64');
    const logoPx = logoModules * cell;
    const lx = (logoStart + margin) * cell;
    const pad = cell * 0.6;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="QR code: register for AIU Rovers">
  <rect width="${size}" height="${size}" fill="#ffffff"/>
  <g fill="${NAVY}">${modules}</g>
  ${finderShapes}
  <rect x="${lx - pad}" y="${lx - pad}" width="${logoPx + pad * 2}" height="${logoPx + pad * 2}" rx="${cell * 2}" fill="#ffffff"/>
  <image href="data:image/png;base64,${emblem}" x="${lx}" y="${lx + logoPx * 0.12}" width="${logoPx}" height="${logoPx * 0.76}" preserveAspectRatio="xMidYMid meet"/>
</svg>
`;

    const svgPath = path.join(imagesDir, 'register-qr.svg');
    fs.writeFileSync(svgPath, svg);
    console.log(`QR for ${url}\n  ${svgPath}`);

    let sharp = null;
    try {
        sharp = require('sharp');
    } catch (_err) {
        console.log('  (install `sharp` to also export a PNG)');
    }
    if (sharp) {
        const pngPath = path.join(imagesDir, 'register-qr.png');
        await sharp(Buffer.from(svg)).resize(1200, 1200).png({ compressionLevel: 9 }).toFile(pngPath);
        console.log(`  ${pngPath}`);
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
