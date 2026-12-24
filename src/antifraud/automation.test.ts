// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientSignals, resetClientSignals } from './automation';

const chromeAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function browser(overrides: Record<string, unknown> = {}) {
  return { userAgent: chromeAgent, language: 'ru-RU', languages: ['ru-RU', 'en'], hardwareConcurrency: 8, plugins: { length: 3 }, webdriver: false, ...overrides };
}

afterEach(() => {
  resetClientSignals();
  vi.unstubAllGlobals();
  delete (window as unknown as Record<string, unknown>).cdc_adoQpoasnfa76pfcZLmcfl;
  delete (window as unknown as Record<string, unknown>).chrome;
});

describe('client automation signals', () => {
  it('keeps an ordinary browser clean with a stable fingerprint', () => {
    (window as unknown as Record<string, unknown>).chrome = {};
    vi.stubGlobal('navigator', Object.create(browser()));

    const signals = clientSignals();
    resetClientSignals();

    expect(signals).toMatchObject({ webdriver: false, driverArtifact: false, automationScore: 0 });
    expect(signals.fingerprint).toMatch(/^[0-9a-f]{8}$/);
    expect(clientSignals().fingerprint).toBe(signals.fingerprint);
  });

  it('reports the webdriver flag of an automated environment', () => {
    expect(clientSignals().webdriver).toBe(true);
  });

  it('adds soft points for a chromium without chrome object, languages and plugins', () => {
    vi.stubGlobal('navigator', Object.create(browser({ languages: [], plugins: { length: 0 }, userAgent: chromeAgent.replace('Chrome', 'HeadlessChrome') })));

    expect(clientSignals().automationScore).toBe(4);
  });

  it('detects chromedriver globals', () => {
    vi.stubGlobal('navigator', Object.create(browser()));
    (window as unknown as Record<string, unknown>).cdc_adoQpoasnfa76pfcZLmcfl = {};

    expect(clientSignals().driverArtifact).toBe(true);
  });

  it('detects a webdriver property redefined on the navigator itself', () => {
    const tampered = Object.create(browser());
    Object.defineProperty(tampered, 'webdriver', { value: false });
    vi.stubGlobal('navigator', tampered);

    expect(clientSignals().driverArtifact).toBe(true);
  });
});
