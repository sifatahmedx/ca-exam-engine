/**
 * CA Exam Engine — Stateless Redirect Worker (caexam.sifatahmed.workers.dev -> https://caexam.pages.dev)
 *
 * Preserves pathname and query string across all routes:
 *   - OPTIONS       -> 204 No Content with CORS headers
 *   - GET / HEAD    -> 301 Moved Permanently to https://caexam.pages.dev${pathname}${search}
 *   - POST / other  -> 307 Temporary Redirect to https://caexam.pages.dev${pathname}${search}
 */

const TARGET_ORIGIN = 'https://caexam.pages.dev';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
};

export default {
  async fetch(request) {
    const method = (request.method || 'GET').toUpperCase();

    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS,
      });
    }

    const url = new URL(request.url);
    const location = `${TARGET_ORIGIN}${url.pathname}${url.search}`;
    const isPermanent = method === 'GET' || method === 'HEAD';
    const status = isPermanent ? 301 : 307;

    return new Response(null, {
      status,
      headers: {
        Location: location,
        'Cache-Control': isPermanent ? 'public, max-age=3600' : 'no-store',
        'Access-Control-Allow-Origin': '*',
      },
    });
  },
};
