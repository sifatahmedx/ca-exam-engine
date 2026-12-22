/**
 * Cloudflare Pages + D1 API base URL for CA Exam Engine.
 *
 * Automated tests (`MODE === 'test'`) default to offline mode unless
 * `VITE_API_BASE_URL` is explicitly provided. When running on a Cloudflare
 * Pages preview or production `.pages.dev` origin, same-origin API requests
 * are used automatically.
 */
export const DEFAULT_CLOUDFLARE_API_BASE_URL = 'https://caexam.pages.dev';

export interface ResolveApiBaseUrlOptions {
  envBaseUrl?: string;
  mode?: string;
  windowLocation?: Pick<Location, 'hostname' | 'origin'> | null;
}

export function resolveCloudflareApiBaseUrl(
  options: ResolveApiBaseUrlOptions = {},
): string {
  const {
    envBaseUrl = import.meta.env.VITE_API_BASE_URL,
    mode = import.meta.env.MODE,
    windowLocation = typeof window !== 'undefined' ? window.location : null,
  } = options;

  let rawBase: string;
  if (envBaseUrl !== undefined) {
    rawBase = envBaseUrl;
  } else if (mode === 'test') {
    rawBase = '';
  } else if (
    windowLocation &&
    typeof windowLocation.hostname === 'string' &&
    windowLocation.hostname.endsWith('.pages.dev') &&
    typeof windowLocation.origin === 'string' &&
    windowLocation.origin.length > 0
  ) {
    rawBase = windowLocation.origin;
  } else {
    rawBase = DEFAULT_CLOUDFLARE_API_BASE_URL;
  }

  return rawBase.trim().replace(/\/+$/, '');
}

export const CLOUDFLARE_API_BASE_URL = resolveCloudflareApiBaseUrl();
