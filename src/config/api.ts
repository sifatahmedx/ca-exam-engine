/**
 * Cloudflare Pages + D1 API base URL for CA Exam Engine.
 *
 * Resolution rules:
 * - Explicit non-empty `VITE_API_BASE_URL`: use it (trimmed, no trailing slash).
 * - Unset or empty string `''` (matching `.env.example`):
 *   - In Vitest / `mode === 'test'`: return `null` (offline).
 *   - On Vite HMR dev ports (`localhost:5173`, `127.0.0.1:5173`): return `null`
 *     so `pnpm dev:vite` runs offline without hitting production.
 *   - On `localhost:8788` / `127.0.0.1:8788` (`wrangler pages dev`), `*.pages.dev`,
 *     or any non-dev deployed http/https origin: return `''` (same-origin `/api/*`).
 */
export const DEFAULT_CLOUDFLARE_API_BASE_URL = 'https://caexam.pages.dev';

export interface ResolveApiBaseUrlOptions {
  envBaseUrl?: string;
  mode?: string;
  windowLocation?: {
    hostname?: string;
    origin?: string;
    port?: string;
    protocol?: string;
  } | null;
}

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const VITE_HMR_DEV_PORTS = new Set(['5173']);

function extractLocationParts(
  loc: ResolveApiBaseUrlOptions['windowLocation'],
): { hostname: string; port: string; protocol: string } | null {
  if (!loc) return null;

  let hostname =
    typeof loc.hostname === 'string' ? loc.hostname.trim().toLowerCase() : '';
  let port = typeof loc.port === 'string' ? loc.port.trim() : '';
  let protocol =
    typeof loc.protocol === 'string' ? loc.protocol.trim().toLowerCase() : '';

  if (typeof loc.origin === 'string' && loc.origin.trim().length > 0) {
    try {
      const parsed = new URL(loc.origin.trim());
      if (!hostname) hostname = parsed.hostname.toLowerCase();
      if (!port) port = parsed.port;
      if (!protocol) protocol = parsed.protocol.toLowerCase();
    } catch {
      // Ignore unparseable origin strings
    }
  }

  return { hostname, port, protocol };
}

export function resolveCloudflareApiBaseUrl(
  options: ResolveApiBaseUrlOptions = {},
): string | null {
  const {
    envBaseUrl = import.meta.env.VITE_API_BASE_URL,
    mode = import.meta.env.MODE,
    windowLocation = typeof window !== 'undefined' ? window.location : null,
  } = options;

  if (typeof envBaseUrl === 'string') {
    const trimmed = envBaseUrl.trim().replace(/\/+$/, '');
    if (trimmed.length > 0) {
      return trimmed;
    }
  }

  if (mode === 'test') {
    return null;
  }

  const parts = extractLocationParts(windowLocation);
  if (!parts) {
    return null;
  }

  if (LOCAL_HOSTNAMES.has(parts.hostname) && VITE_HMR_DEV_PORTS.has(parts.port)) {
    return null;
  }

  if (parts.protocol && parts.protocol !== 'http:' && parts.protocol !== 'https:') {
    return null;
  }

  if (parts.hostname || parts.protocol === 'http:' || parts.protocol === 'https:') {
    return '';
  }

  return null;
}

export const CLOUDFLARE_API_BASE_URL: string | null = resolveCloudflareApiBaseUrl();

export function isCloudApiEnabled(
  apiBase: string | null = CLOUDFLARE_API_BASE_URL,
): boolean {
  return apiBase !== null;
}
