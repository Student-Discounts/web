// @vitest-environment happy-dom
/// <reference lib="es2024.promise" />
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { initializeObservability } from '../observability';
import { collectTelemetry } from '../test/captureTelemetry';
import { api, publicApi, tokens } from './http';

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ sampleRate: 1 })));
  await initializeObservability();
});

afterEach(() => {
  tokens.clear();
  vi.unstubAllGlobals();
});

afterAll(() => vi.useRealTimers());

it('keeps one refresh for concurrent 401s and traces retries without exposing session or request data', async () => {
  const oldToken = 'private-old-token';
  const refreshToken = 'private-refresh-token';
  const newToken = 'private-new-token';
  const traceId = 'a4d6c9e22e7f419aa900266c2fd30ed7';
  const responseValue = 'private-response-data';
  const requestId = 'private-request-identifier';
  tokens.store({ accessToken: oldToken, refreshToken, expiresIn: 30, refreshExpiresIn: 120, tokenType: 'Bearer' });
  const { promise: refreshResponse, resolve: releaseRefresh } = Promise.withResolvers<Response>();
  const calls: { method?: string; authorization: string | null }[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    expect(headers.get('traceparent')).toBeNull();
    expect(headers.get('tracestate')).toBeNull();
    expect(headers.get('baggage')).toBeNull();
    const authorization = headers.get('authorization');
    calls.push({ method: init?.method, authorization });
    if (url.endsWith('/api/v1/auth/refresh')) {
      expect(init?.body).toBe(JSON.stringify({ refreshToken }));
      return refreshResponse;
    }
    if (authorization === `Bearer ${oldToken}`) return Response.json({}, { status: 401 });
    expect(authorization).toBe(`Bearer ${newToken}`);
    return Response.json({ value: responseValue }, { headers: { 'X-Trace-ID': traceId.toUpperCase() } });
  }));

  const requests = Promise.all([
    api('GET', `/api/v1/submissions/${requestId}?q=${requestId}`),
    api('GET', `/api/v1/submissions/${requestId}/versions`),
  ]);
  await vi.advanceTimersByTimeAsync(0);
  expect(calls).toEqual([
    { method: 'GET', authorization: `Bearer ${oldToken}` },
    { method: 'GET', authorization: `Bearer ${oldToken}` },
    { method: 'POST', authorization: null },
  ]);
  releaseRefresh(Response.json({ accessToken: newToken, refreshToken: 'private-new-refresh-token' }));
  await expect(requests).resolves.toEqual([{ value: responseValue }, { value: responseValue }]);
  expect(calls.slice(3)).toEqual([
    { method: 'GET', authorization: `Bearer ${newToken}` },
    { method: 'GET', authorization: `Bearer ${newToken}` },
  ]);

  const spans = (await collectTelemetry()).flatMap(({ spans }) => spans);
  expect(spans.map(({ name, attributes }) => ({ name, attributes }))).toEqual([
    { name: 'web.api', attributes: { 'http.request.method': 'GET', 'http.response.status_code': 401 } },
    { name: 'web.api', attributes: { 'http.request.method': 'GET', 'http.response.status_code': 401 } },
    { name: 'web.api', attributes: { 'http.request.method': 'POST', 'http.response.status_code': 200 } },
    { name: 'web.api', attributes: { 'http.request.method': 'GET', 'http.response.status_code': 200, 'backend.trace_id': traceId } },
    { name: 'web.api', attributes: { 'http.request.method': 'GET', 'http.response.status_code': 200, 'backend.trace_id': traceId } },
  ]);
  expect(spans.slice(3).map((span) => span.spanContext().traceId)).not.toContain(traceId);
  const payload = JSON.stringify(spans.map(({ attributes, events, links }) => ({ attributes, events, links })));
  for (const secret of [oldToken, refreshToken, newToken, requestId, responseValue]) {
    expect(payload).not.toContain(secret);
  }
});

it('classifies network and HTTP errors without collecting errors or malformed trace IDs', async () => {
  const privateValue = 'do-not-collect-error-text';
  const fetchRequest = vi.fn()
    .mockRejectedValueOnce(new TypeError(privateValue))
    .mockResolvedValueOnce(Response.json({ detail: privateValue }, {
      status: 403, headers: { 'X-Trace-ID': `${'0'.repeat(32)}, invalid`, 'X-Correlation-ID': 'keep-in-api-error' },
    }));
  vi.stubGlobal('fetch', fetchRequest);

  await expect(publicApi('POST', '/api/v1/auth/login', { password: privateValue })).rejects.toMatchObject({ status: 0 });
  await expect(publicApi('GET', '/api/v1/submissions')).rejects.toMatchObject({
    status: 403, message: privateValue, correlationId: 'keep-in-api-error',
  });
  const spans = (await collectTelemetry()).flatMap(({ spans }) => spans);
  expect(spans.map(({ attributes }) => attributes)).toEqual([
    { 'http.request.method': 'POST', 'error.type': 'network_error' },
    { 'http.request.method': 'GET', 'http.response.status_code': 403 },
  ]);
  expect(JSON.stringify(spans.map(({ attributes, events, links }) => ({ attributes, events, links })))).not.toContain(privateValue);
});

it('does not report a canceled request as a network error', async () => {
  const controller = new AbortController();
  const fetchRequest = vi.fn(async () => {
    controller.abort();
    throw controller.signal.reason;
  });
  vi.stubGlobal('fetch', fetchRequest);

  for (let attempt = 0; attempt < 2; attempt++) {
    await expect(publicApi('GET', '/search', undefined, { signal: controller.signal }))
      .rejects.toMatchObject({ name: 'AbortError' });
  }
  expect(fetchRequest).toHaveBeenCalledTimes(1);

  const spans = (await collectTelemetry()).flatMap(({ spans }) => spans);
  expect(spans.map(({ attributes }) => attributes)).toEqual([{ 'http.request.method': 'GET' }]);
});
