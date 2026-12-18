import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sentryVitePlugin } from '@sentry/vite-plugin';

// OTA-/Bundle-Nummer: Version + Kurz-Hash des Commits + Build-Zeit. Sie identifiziert genau diesen Web-Stand,
// auch wenn die APK-Hülle (Capacitor) älter ist. Wird in den Optionen angezeigt und als ota-manifest.json abgelegt.
function commitHash() {
  const env = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (env) return env.slice(0, 7);
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'dev'; }
}
const version = JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version;
const build = { version, commit: commitHash(), time: new Date().toISOString() };
build.id = `${version}+${build.commit}`;

// Source Maps für Sentry: nur mit SENTRY_AUTH_TOKEN (Vercel-Umgebungsvariable). Ohne Token passiert nichts.
// Die Maps werden nach dem Hochladen gelöscht und landen weder im Web-Stand noch im OTA-Bundle.
const sentryToken = process.env.SENTRY_AUTH_TOKEN;

export default defineConfig({
  // pilot.html: Entwickler-Vergleichsseite des Grafik-Piloten (alt / KI-Teile / KI-Frames), wird mitgebaut.
  build: { sourcemap: sentryToken ? 'hidden' : false, rollupOptions: { input: { main: resolve('index.html'), pilot: resolve('pilot.html'), galerie: resolve('galerie.html'), raumkampf: resolve('raumkampf.html') } } },
  base: './',
  define: { __OTA__: JSON.stringify(build) },
  plugins: [
    react(),
    {
      name: 'ota-manifest',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'ota-manifest.json', source: JSON.stringify(build, null, 2) });
      },
    },
    sentryToken &&
      sentryVitePlugin({
        authToken: sentryToken,
        org: 'luca-bose',
        project: 'nova-vanguard',
        url: 'https://de.sentry.io',
        release: { name: `nova-vanguard@${version}` },
        sourcemaps: { filesToDeleteAfterUpload: ['dist/**/*.map'] },
        telemetry: false,
      }),
  ].filter(Boolean),
});
