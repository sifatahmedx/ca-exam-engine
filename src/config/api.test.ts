import { describe, expect, it } from 'vitest';
import {
  CLOUDFLARE_API_BASE_URL,
  DEFAULT_CLOUDFLARE_API_BASE_URL,
  isCloudApiEnabled,
  resolveCloudflareApiBaseUrl,
} from './api';

describe('api config', () => {
  it('keeps test mode offline (null) and reports isCloudApiEnabled accurately', () => {
    expect(DEFAULT_CLOUDFLARE_API_BASE_URL).toBe('https://caexam.pages.dev');
    expect(CLOUDFLARE_API_BASE_URL).toBeNull();
    expect(isCloudApiEnabled(CLOUDFLARE_API_BASE_URL)).toBe(false);
    expect(isCloudApiEnabled('')).toBe(true);
    expect(isCloudApiEnabled('https://caexam.pages.dev')).toBe(true);

    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: undefined,
        mode: 'test',
        windowLocation: {
          hostname: 'caexam.pages.dev',
          origin: 'https://caexam.pages.dev',
        },
      }),
    ).toBeNull();

    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: '',
        mode: 'test',
        windowLocation: {
          hostname: 'caexam.pages.dev',
          origin: 'https://caexam.pages.dev',
        },
      }),
    ).toBeNull();
  });

  it('returns null (offline) on Vite HMR dev server ports (5173)', () => {
    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: undefined,
        mode: 'development',
        windowLocation: {
          hostname: 'localhost',
          origin: 'http://localhost:5173',
          port: '5173',
          protocol: 'http:',
        },
      }),
    ).toBeNull();

    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: '',
        mode: 'development',
        windowLocation: {
          hostname: '127.0.0.1',
          origin: 'http://127.0.0.1:5173',
        },
      }),
    ).toBeNull();
  });

  it('returns same-origin empty string on wrangler pages dev (8788), .pages.dev, and deployed origins', () => {
    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: undefined,
        mode: 'development',
        windowLocation: {
          hostname: 'localhost',
          origin: 'http://localhost:8788',
          port: '8788',
          protocol: 'http:',
        },
      }),
    ).toBe('');

    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: '',
        mode: 'production',
        windowLocation: {
          hostname: '127.0.0.1',
          origin: 'http://127.0.0.1:8788',
        },
      }),
    ).toBe('');

    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: undefined,
        mode: 'production',
        windowLocation: {
          hostname: 'preview-123.caexam.pages.dev',
          origin: 'https://preview-123.caexam.pages.dev/',
        },
      }),
    ).toBe('');

    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: '',
        mode: 'production',
        windowLocation: {
          hostname: 'caexam.example.org',
          origin: 'https://caexam.example.org',
        },
      }),
    ).toBe('');
  });

  it('respects explicit non-empty VITE_API_BASE_URL and strips trailing slashes', () => {
    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: ' https://custom-api.example.com/// ',
        mode: 'production',
        windowLocation: {
          hostname: 'caexam.pages.dev',
          origin: 'https://caexam.pages.dev',
        },
      }),
    ).toBe('https://custom-api.example.com');

    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: 'http://localhost:8788/',
        mode: 'test',
        windowLocation: null,
      }),
    ).toBe('http://localhost:8788');
  });
});
