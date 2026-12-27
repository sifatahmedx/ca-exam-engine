import { describe, expect, it } from 'vitest';
import {
  CLOUDFLARE_API_BASE_URL,
  DEFAULT_CLOUDFLARE_API_BASE_URL,
  resolveCloudflareApiBaseUrl,
} from './api';

describe('api config', () => {
  it('defaults to https://caexam.pages.dev and keeps test mode offline', () => {
    expect(DEFAULT_CLOUDFLARE_API_BASE_URL).toBe('https://caexam.pages.dev');
    expect(CLOUDFLARE_API_BASE_URL).toBe('');
    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: undefined,
        mode: 'test',
        windowLocation: {
          hostname: 'caexam.pages.dev',
          origin: 'https://caexam.pages.dev',
        },
      }),
    ).toBe('');
  });

  it('uses same-origin window.location.origin on .pages.dev deployments', () => {
    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: undefined,
        mode: 'production',
        windowLocation: {
          hostname: 'preview-123.caexam.pages.dev',
          origin: 'https://preview-123.caexam.pages.dev/',
        },
      }),
    ).toBe('https://preview-123.caexam.pages.dev');
  });

  it('falls back to DEFAULT_CLOUDFLARE_API_BASE_URL off .pages.dev and respects explicit VITE_API_BASE_URL', () => {
    expect(
      resolveCloudflareApiBaseUrl({
        envBaseUrl: undefined,
        mode: 'production',
        windowLocation: {
          hostname: 'localhost',
          origin: 'http://localhost:5173',
        },
      }),
    ).toBe('https://caexam.pages.dev');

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
  });
});
