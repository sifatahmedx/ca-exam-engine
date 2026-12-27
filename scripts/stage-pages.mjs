import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const privateDir = path.resolve(
  repoRoot,
  process.env.CA_PRIVATE_CF_DIR || path.join('..', 'ca-exam-engine-private', 'cloudflare'),
);

const workerSrc = path.join(privateDir, 'worker.js');
const routesSrc = path.join(privateDir, 'pages-routes.json');

const missing = [];
if (!fs.existsSync(workerSrc)) missing.push(workerSrc);
if (!fs.existsSync(routesSrc)) missing.push(routesSrc);

if (missing.length > 0) {
  console.error(
    `[stage-pages] Refusing to stage a static-only dist/ because required private Cloudflare backend files are missing:\n  - ${missing.join('\n  - ')}\nSet CA_PRIVATE_CF_DIR or ensure ../ca-exam-engine-private/cloudflare/ contains worker.js and pages-routes.json.`,
  );
  process.exit(1);
}

const viteBin = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const result = spawnSync(process.execPath, [viteBin, 'build'], {
  cwd: repoRoot,
  stdio: 'inherit',
  env: { ...process.env, VITE_BASE_PATH: '/' },
});

if (result.error) {
  console.error(`[stage-pages] Failed to run Vite build: ${result.error.message}`);
  process.exit(1);
}

if (typeof result.status === 'number' && result.status !== 0) {
  process.exit(result.status);
}

if (result.signal) {
  console.error(`[stage-pages] Vite build terminated by signal ${result.signal}`);
  process.exit(1);
}

const distDir = path.join(repoRoot, 'dist');
fs.copyFileSync(workerSrc, path.join(distDir, '_worker.js'));
fs.copyFileSync(routesSrc, path.join(distDir, '_routes.json'));

console.log(
  `[stage-pages] Staged dist/_worker.js and dist/_routes.json from ${privateDir}`,
);
