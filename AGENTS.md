## Cloudflare Pages & Deployment

- **Primary host:** Cloudflare Pages at `https://caexam.pages.dev` (project `caexam`, root `wrangler.toml`, `pages_build_output_dir = "dist"`).
- **Commands:**
  - `npm run dev` — builds Pages bundle and runs `wrangler pages dev dist` with local D1 (`DB` -> `ca-exam-engine-db` via root `wrangler.toml`).
  - `npm run dev:vite` — frontend-only Vite HMR (no local API/D1).
  - `npm run build:pages` — runs `scripts/stage-pages.mjs` (`VITE_BASE_PATH=/` build + stages `dist/_worker.js` and `dist/_routes.json`).
  - `npm run deploy` — `npm run build:pages && npx wrangler pages deploy dist --project-name=caexam`.
  - `npm run deploy:redirect` — `npx wrangler deploy --config redirect-worker/wrangler.toml`.
- **Backend API (same-origin `/api/*`, `/health`; no CORS):**
  - Private `worker.js`, `pages-routes.json`, and `schema.sql` intentionally live outside this public repo in `../ca-exam-engine-private/cloudflare/` (override via `CA_PRIVATE_CF_DIR`).
  - Do NOT look for `functions/api/[[path]].ts` and NEVER commit private backend files or grading keys to this repo.
  - Never deploy bare `dist/` without `dist/_worker.js` and `dist/_routes.json` staged by `npm run build:pages`.
- **Legacy redirect Worker (`caexam.sifatahmed.workers.dev`):**
  - Isolated in `redirect-worker/` (`redirect-worker/wrangler.toml`, stateless `302`/`307`, no `[assets]` or D1).
  - Never deploy app features to `redirect-worker/` or run plain `wrangler deploy` from repo root.
  - Never probe `*.workers.dev` locally (user's ISP hangs on that subdomain).
- **Database safety:** Never reset, drop, or run destructive migrations on D1 `ca-exam-engine-db` (`69bc6f45-0dc9-40ba-b833-46677be8666d`).
- **Windows shell:** Use `npm.cmd`, `npx.cmd`, and `node` in PowerShell (`.ps1` shims are blocked), and `;` instead of `&&` in PowerShell 5.1.

## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues for this repo using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.
