import { afterEach, beforeEach, expect, it, vi } from 'vitest';
let loadMaps: typeof import('./loader').loadMaps;

const scripts: HTMLScriptElement[] = [];
beforeEach(async () => {
  vi.resetModules();
  loadMaps = (await import('./loader')).loadMaps;
  vi.useFakeTimers();
  vi.stubEnv('VITE_YANDEX_MAPS_API_KEY', 'fake-test-key');
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', {
    createElement: () => ({ remove: vi.fn() }),
    head: { append: (script: HTMLScriptElement) => scripts.push(script) },
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  scripts.length = 0;
});

it('does not request the SDK without a key', async () => {
  vi.stubEnv('VITE_YANDEX_MAPS_API_KEY', ' ');
  await expect(loadMaps()).rejects.toThrow('missing-key');
  expect(scripts).toHaveLength(0);
});

it('times out and releases the failed script for retry', async () => {
  const failure = expect(loadMaps()).rejects.toThrow('timeout');
  await vi.advanceTimersByTimeAsync(10_000);
  await failure;
  expect(scripts[0].remove).toHaveBeenCalledOnce();
});

it('shares one load, retries network errors and waits for SDK readiness', async () => {
  const first = loadMaps();
  expect(loadMaps()).toBe(first);
  expect(scripts).toHaveLength(1);
  scripts[0].onerror?.('network');
  await expect(first).rejects.toThrow('network');
  const second = loadMaps();
  const sdk = { ready: Promise.resolve() };
  vi.stubGlobal('ymaps3', sdk);
  scripts[1].onload?.(new Event('load'));
  await expect(second).resolves.toBe(sdk);
  expect(loadMaps()).toBe(second);
  expect(vi.getTimerCount()).toBe(0);
});

it('requests a fresh SDK if the first readiness promise rejects', async () => {
  const first = loadMaps();
  vi.stubGlobal('ymaps3', { ready: Promise.reject(new Error('failed')) });
  scripts[0].onload?.(new Event('load'));
  await expect(first).rejects.toThrow('sdk-ready');
  const retry = loadMaps();
  expect(scripts).toHaveLength(2);
  const sdk = { ready: Promise.resolve() };
  vi.stubGlobal('ymaps3', sdk);
  scripts[1].onload?.(new Event('load'));
  await expect(retry).resolves.toBe(sdk);
});
