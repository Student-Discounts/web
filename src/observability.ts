import type { Span, Tracer } from '@opentelemetry/api';
import { matchRoutes, type RouteObject } from 'react-router-dom';

let initialization: Promise<void> | undefined;
let tracer: Tracer | undefined;
let nextErrorAt = -Infinity;

export function initializeObservability(): Promise<void> {
  return initialization ??= enableObservability();
}

async function enableObservability(): Promise<void> {
  try {
    const response = await fetch('/__telemetry/config', {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok || response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return;
    }
    const config: unknown = await response.json();
    if (typeof config !== 'object' || config === null || !('sampleRate' in config)) return;
    const { sampleRate } = config;
    if (typeof sampleRate !== 'number' || !(sampleRate > 0 && sampleRate <= 1)) return;

    // Load the optional SDK only when this server opts the browser in.
    const [{ WebTracerProvider, BatchSpanProcessor, TraceIdRatioBasedSampler }, { resourceFromAttributes }, { OTLPTraceExporter }] =
      await Promise.all([
        import('@opentelemetry/sdk-trace-web'),
        import('@opentelemetry/resources'),
        import('@opentelemetry/exporter-trace-otlp-http'),
      ]);
    const exporter = new OTLPTraceExporter({
      url: new URL('/__telemetry/v1/traces', window.location.origin).href,
      concurrencyLimit: 1,
      timeoutMillis: 3000,
    });
    const provider = new WebTracerProvider({
      resource: resourceFromAttributes({ 'service.name': 'web' }),
      sampler: new TraceIdRatioBasedSampler(sampleRate),
      spanProcessors: [new BatchSpanProcessor(exporter, {
        maxQueueSize: 128,
        maxExportBatchSize: 32,
        scheduledDelayMillis: 1000,
        exportTimeoutMillis: 3000,
      })],
    });
    // Use this provider directly: do not register a propagator or modify public requests.
    tracer = provider.getTracer('sd-web');
    window.addEventListener('error', () => recordError('error'));
    window.addEventListener('unhandledrejection', () => recordError('unhandledrejection'));
  } catch {
    // The configuration or collector can be unavailable without affecting the app.
  }
}

export function recordNavigation(routes: RouteObject[], pathname: string): void {
  if (!tracer) return;
  const matches = matchRoutes(routes, pathname);
  let template = '';
  for (const { route } of matches ?? []) {
    const path = route.path;
    if (!path) continue;
    template = path.startsWith('/') ? path : `${template.replace(/\/$/, '')}/${path}`;
  }
  tracer.startSpan('web.navigation', {
    attributes: { 'http.route': !matches || template === '/*' ? 'unmatched' : template || '/' },
  }).end();
}

function recordError(kind: 'error' | 'unhandledrejection'): void {
  const now = performance.now();
  if (now < nextErrorAt) return;
  nextErrorAt = now + 5000;
  tracer?.startSpan('web.error', { attributes: { kind } }).end();
}

export function startApiSpan(method: string): Span | undefined {
  return tracer?.startSpan('web.api', { attributes: { 'http.request.method': method } });
}

export function finishApiSpan(span: Span | undefined, response?: Response): void {
  if (!span) return;
  if (response) {
    span.setAttribute('http.response.status_code', response.status);
    const traceId = response.headers.get('X-Trace-ID');
    if (traceId && /^[a-f0-9]{32}$/i.test(traceId) && !/^0+$/.test(traceId)) {
      span.setAttribute('backend.trace_id', traceId.toLowerCase());
    }
  } else {
    span.setAttribute('error.type', 'network_error');
  }
  span.end();
}
