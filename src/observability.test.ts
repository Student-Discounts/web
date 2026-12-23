// @vitest-environment happy-dom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectTelemetry } from './test/captureTelemetry';

beforeEach(() => {
  // Reload the singleton for each distinct boot configuration.
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

describe('browser telemetry config', () => {
  it.each([
    ['disabled', () => new Response(null, { status: 404 })],
    ['SPA fallback', () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })],
    ['malformed JSON', () => new Response('{', { headers: { 'Content-Type': 'application/json' } })],
    ['missing rate', () => Response.json({})],
    ['nonnumeric rate', () => Response.json({ sampleRate: '1' })],
    ['negative rate', () => Response.json({ sampleRate: -0.5 })],
    ['rate above one', () => Response.json({ sampleRate: 1.5 })],
    ['zero sampling', () => Response.json({ sampleRate: 0 })],
  ] as const)('does not send traces for %s', async (_label, configResponse) => {
    vi.stubGlobal('fetch', vi.fn(async () => configResponse()));
    const { initializeObservability, recordNavigation, startApiSpan, finishApiSpan } = await import('./observability');
    await initializeObservability();
    recordNavigation([{ path: '/search' }], '/search');
    finishApiSpan(startApiSpan('GET'), new Response());
    window.dispatchEvent(new ErrorEvent('error', { message: 'do-not-collect' }));
    expect(await collectTelemetry()).toEqual([]);
  });
});

it('exports only declared route templates and throttled error kinds under Strict Mode', async () => {
  const fetchConfig = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ sampleRate: 1 }));
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    if (url === '/__telemetry/config') return fetchConfig(url, init);
    if (url.includes('/api/v1/search/places?')) return Promise.resolve(Response.json([]));
    return Promise.resolve(Response.json({}, { status: 404 }));
  });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const { App } = await import('./App');
  const { initializeObservability, recordNavigation } = await import('./observability');
  const privateValue = 'do-not-collect-route-fragment-param-or-error';
  const container = document.createElement('div');
  document.body.append(container);
  window.history.replaceState(null, '', `/search?q=${privateValue}#${privateValue}`);
  const root = createRoot(container);

  try {
    const ready = initializeObservability();
    await act(async () => {
      root.render(createElement(StrictMode, null, createElement(App)));
      await ready;
    });
    expect(container.querySelector('h1')?.textContent).toBe('Поиск скидок');
    expect(fetchConfig).toHaveBeenCalledExactlyOnceWith('/__telemetry/config', expect.objectContaining({
      credentials: 'omit', redirect: 'error',
    }));

    await act(async () => {
      window.history.pushState(null, '', `/unknown/${privateValue}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(container.querySelector('h1')?.textContent).toBe('Страница не найдена');

    await act(async () => {
      window.history.pushState(null, '', `/places/${privateValue}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    const routes = [{ path: '/offers/:id' }, { path: '/offers/new' }];
    recordNavigation(routes, '/offers/new');

    const rejection = Object.assign(new Event('unhandledrejection'), { reason: new Error(privateValue) });
    window.dispatchEvent(new ErrorEvent('error', { message: privateValue, error: new Error(privateValue) }));
    window.dispatchEvent(rejection);
    await vi.advanceTimersByTimeAsync(4999);
    window.dispatchEvent(rejection);
    await vi.advanceTimersByTimeAsync(1);
    window.dispatchEvent(rejection);

    const captured = await collectTelemetry();
    expect(new Set(captured.map(({ url }) => url))).toEqual(new Set([`${location.origin}/__telemetry/v1/traces`]));
    const spans = captured.flatMap(({ spans }) => spans);
    expect(spans.filter(({ name }) => name !== 'web.api').map(({ name, attributes }) => ({ name, attributes }))).toEqual([
      { name: 'web.navigation', attributes: { 'http.route': '/search' } },
      { name: 'web.navigation', attributes: { 'http.route': 'unmatched' } },
      { name: 'web.navigation', attributes: { 'http.route': '/places/:placeId' } },
      { name: 'web.navigation', attributes: { 'http.route': '/offers/new' } },
      { name: 'web.error', attributes: { kind: 'error' } },
      { name: 'web.error', attributes: { kind: 'unhandledrejection' } },
    ]);
    expect(spans[0].resource.attributes['service.name']).toBe('web');
    expect(JSON.stringify(spans.map(({ attributes, events, links }) => ({ attributes, events, links })))).not.toContain(privateValue);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
