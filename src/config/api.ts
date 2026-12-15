/**
 * Cloudflare Worker + D1 API base URL for CA Exam Engine.
 *
 * Automated tests (`MODE === 'test'`) default to offline mode unless
 * `VITE_API_BASE_URL` is explicitly provided.
 */
export const DEFAULT_CLOUDFLARE_API_BASE_URL =
  'https://ca-exam-engine-api.ca-exam-engine.workers.dev';

export const CLOUDFLARE_API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.MODE === 'test' ? '' : DEFAULT_CLOUDFLARE_API_BASE_URL)
)
  .trim()
  .replace(/\/+$/, '');
