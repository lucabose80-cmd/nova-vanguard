// Läuft nach `vite build`: packt dist/ als ota-bundle.zip und ergänzt ota-manifest.json um die SHA-256-Prüfsumme.
// Die APK (Capgo CapacitorUpdater, autoUpdate aus) lädt Manifest und Zip von der Vercel-Domain (siehe src/native/ota.js).
// Mit OTA_BUNDLE=0 wird nichts gepackt (APK-Build: das Bundle soll nicht in der APK stecken).
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';
import { zipSync } from 'fflate';

if (process.env.OTA_BUNDLE === '0') process.exit(0);

const dist = 'dist';
const SKIP = new Set(['ota-bundle.zip']);
const files = {};
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else {
      const rel = relative(dist, p).split(sep).join('/');
      // pilot/: Bilder der Grafik-Pilot-Vergleichsseite (nur Web), nicht ins OTA-Paket
      if (!SKIP.has(rel) && !rel.startsWith('pilot/')) files[rel] = new Uint8Array(readFileSync(p));
    }
  }
})(dist);

if (!files['index.html']) throw new Error('dist/index.html fehlt, Bundle ungültig');
const zip = zipSync(files, { level: 9 });
writeFileSync(join(dist, 'ota-bundle.zip'), zip);

const manifestPath = join(dist, 'ota-manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.bundle = 'ota-bundle.zip';
manifest.sha256 = createHash('sha256').update(zip).digest('hex');
manifest.size = zip.length;
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(`OTA-Bundle ${manifest.id}: ${(zip.length / 1024).toFixed(0)} KB, sha256 ${manifest.sha256.slice(0, 12)}…`);
