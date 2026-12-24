import { API_BASE_URL, currentAccessToken } from '@/api/http';
import { clientSignals } from './automation';

export type ActivityType =
  | 'PAGE_VIEW'
  | 'SEARCH'
  | 'PLACE_VIEW'
  | 'MAP_MOVE'
  | 'SUBMISSION_STARTED'
  | 'SUBMISSION_SENT'
  | 'REPORT_SENT'
  | 'LOGIN'
  | 'REGISTER';

const TOKEN_KEY = 'sd.visitorToken';
const MAX_BATCH = 20;
const FLUSH_DELAY_MS = 5000;
const MAX_QUEUE = 100;
const MAX_FAILURES = 3;

interface State {
  queue: ActivityType[];
  token: string | null;
  tokenRequest: Promise<string | null> | null;
  timer: ReturnType<typeof setTimeout> | null;
  failures: number;
  disabled: boolean;
}

const state: State = { queue: [], token: null, tokenRequest: null, timer: null, failures: 0, disabled: false };

export function antifraudEnabled(): boolean {
  return import.meta.env.VITE_ANTIFRAUD_ENABLED !== 'false' && !state.disabled;
}

export function trackActivity(type: ActivityType) {
  if (!antifraudEnabled()) return;
  if (state.queue.length >= MAX_QUEUE) state.queue.shift();
  state.queue.push(type);
  if (state.queue.length >= MAX_BATCH) {
    void flushActivity();
  } else if (!state.timer) {
    state.timer = setTimeout(() => void flushActivity(), FLUSH_DELAY_MS);
  }
}

export async function flushActivity(keepalive = false): Promise<void> {
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
  if (!antifraudEnabled() || state.queue.length === 0) return;
  const events = state.queue.splice(0, MAX_BATCH);
  const token = await visitorToken();
  if (state.disabled) return;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const access = currentAccessToken();
  if (access) headers.Authorization = `Bearer ${access}`;
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/antifraud/events`, {
      method: 'POST',
      headers,
      keepalive,
      body: JSON.stringify({ token: token ?? undefined, events: events.map((type) => ({ type })), client: clientBody() }),
    });
    handle(response.status);
  } catch {
    fail();
  }
  if (state.queue.length > 0 && !state.disabled) trackLater();
}

function clientBody() {
  const signals = clientSignals();
  return { ...signals, fingerprint: signals.fingerprint || undefined };
}

function trackLater() {
  if (!state.timer) state.timer = setTimeout(() => void flushActivity(), FLUSH_DELAY_MS);
}

async function visitorToken(): Promise<string | null> {
  if (state.token) return state.token;
  if (!state.tokenRequest) {
    state.tokenRequest = requestToken().finally(() => {
      state.tokenRequest = null;
    });
  }
  return state.tokenRequest;
}

async function requestToken(): Promise<string | null> {
  const previous = readToken();
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/antifraud/visitor-tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(previous ? { token: previous } : {}),
    });
    if (!response.ok) {
      handle(response.status);
      return previous;
    }
    const issued = (await response.json()) as { token?: unknown };
    if (typeof issued.token !== 'string') return previous;
    state.token = issued.token;
    writeToken(issued.token);
    return issued.token;
  } catch {
    fail();
    return previous;
  }
}

function handle(status: number) {
  if (status === 404) {
    state.disabled = true;
    state.queue = [];
  } else if (status >= 500 || status === 0) {
    fail();
  } else {
    state.failures = 0;
  }
}

function fail() {
  state.failures += 1;
  if (state.failures >= MAX_FAILURES) {
    state.disabled = true;
    state.queue = [];
  }
}

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    return;
  }
}

export function installActivityFlush() {
  if (typeof window === 'undefined') return;
  window.addEventListener('pagehide', () => void flushActivity(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushActivity(true);
  });
}

export function resetActivity() {
  if (state.timer) clearTimeout(state.timer);
  state.queue = [];
  state.token = null;
  state.tokenRequest = null;
  state.timer = null;
  state.failures = 0;
  state.disabled = false;
}

export function queuedActivity(): readonly ActivityType[] {
  return state.queue;
}

export function trackedOnSuccess<T>(type: ActivityType, request: Promise<T>): Promise<T> {
  return request.then((result) => {
    trackActivity(type);
    return result;
  });
}
