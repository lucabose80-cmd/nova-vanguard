import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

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

export default defineConfig({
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
  ],
});
