import type { ReadableSpan } from '@opentelemetry/sdk-trace-web';
import { vi } from 'vitest';

const { batches } = vi.hoisted(() => ({ batches: [] as { url: string; spans: ReadableSpan[] }[] }));

vi.mock('@opentelemetry/exporter-trace-otlp-http', () => ({
  OTLPTraceExporter: class {
    constructor(private readonly options: { url: string }) {}

    export(spans: ReadableSpan[], callback: (result: { code: 0 }) => void) {
      batches.push({ url: this.options.url, spans });
      callback({ code: 0 });
    }

    shutdown() {
      return Promise.resolve();
    }
  },
}));

export async function collectTelemetry() {
  await vi.advanceTimersByTimeAsync(1000);
  return batches.splice(0);
}
