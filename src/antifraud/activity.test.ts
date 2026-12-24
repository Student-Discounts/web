import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tokens } from '@/api/http';
import { flushActivity, queuedActivity, resetActivity, trackActivity, trackedOnSuccess } from './activity';

const pair = { accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 300, refreshExpiresIn: 3600 };

let storage: Map<string, string>;

beforeEach(() => {
  storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  resetActivity();
});

afterEach(() => {
  resetActivity();
  tokens.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function path(call: Parameters<typeof fetch>) {
  return String(call[0]).replace(/^https?:\/\/[^/]+/, '');
}

function body(call: Parameters<typeof fetch>) {
  return JSON.parse(String(call[1]?.body)) as Record<string, unknown>;
}

describe('antifraud activity', () => {
  it('obtains a visitor token once and sends the batch with client signals and bearer', async () => {
    tokens.store(pair);
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ token: 'v1.token', visitorId: 'id', expiresIn: 100 }))
      .mockResolvedValueOnce(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetcher);

    trackActivity('PAGE_VIEW');
    trackActivity('SEARCH');
    await flushActivity();

    expect(fetcher.mock.calls.map(path)).toEqual(['/api/v1/antifraud/visitor-tokens', '/api/v1/antifraud/events']);
    const sent = body(fetcher.mock.calls[1]);
    expect(sent.token).toBe('v1.token');
    expect(sent.events).toEqual([{ type: 'PAGE_VIEW' }, { type: 'SEARCH' }]);
    expect(sent.client).toMatchObject({ webdriver: false, automationScore: expect.any(Number) });
    expect((fetcher.mock.calls[1][1]?.headers as Record<string, string>).Authorization).toBe('Bearer access');
    expect(storage.get('sd.visitorToken')).toBe('v1.token');
    expect(queuedActivity()).toHaveLength(0);
  });

  it('renews a stored token instead of starting a new visitor', async () => {
    storage.set('sd.visitorToken', 'v1.previous');
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ token: 'v1.renewed' }))
      .mockResolvedValueOnce(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetcher);

    trackActivity('PAGE_VIEW');
    await flushActivity();

    expect(body(fetcher.mock.calls[0])).toEqual({ token: 'v1.previous' });
    expect(body(fetcher.mock.calls[1]).token).toBe('v1.renewed');
  });

  it('flushes immediately when the batch is full', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ token: 'v1.token' }))
      .mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetcher);

    for (let i = 0; i < 20; i++) trackActivity('MAP_MOVE');
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));

    expect((body(fetcher.mock.calls[1]).events as unknown[]).length).toBe(20);
  });

  it('sends after the delay when the batch is small', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ token: 'v1.token' }))
      .mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetcher);

    trackActivity('PAGE_VIEW');
    expect(fetcher).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);

    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('stops tracking when the service is not deployed', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetcher);

    trackActivity('PAGE_VIEW');
    await flushActivity();
    trackActivity('SEARCH');
    await flushActivity();

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(queuedActivity()).toHaveLength(0);
  });

  it('stops tracking after repeated network failures without throwing', async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetcher);

    for (let attempt = 0; attempt < 5; attempt++) {
      trackActivity('PAGE_VIEW');
      await expect(flushActivity()).resolves.toBeUndefined();
    }

    expect(fetcher.mock.calls.length).toBeLessThanOrEqual(3);
  });

  it('records an activity only when the wrapped request succeeds', async () => {
    await trackedOnSuccess('LOGIN', Promise.resolve('ok'));
    await expect(trackedOnSuccess('REGISTER', Promise.reject(new Error('conflict')))).rejects.toThrow('conflict');

    expect(queuedActivity()).toEqual(['LOGIN']);
  });
});
