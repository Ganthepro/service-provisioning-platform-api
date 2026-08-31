/**
 * OpenTelemetry bootstrap.
 *
 * This MUST be the first import of `main.ts`. The auto-instrumentations patch
 * core modules (`http`, `express`, `mongodb`, ...) at require time, so the SDK
 * has to start before Nest — and therefore before `@nestjs/platform-express`
 * captures its own reference to `http`. Starting it from inside a Nest provider
 * is too late: instruments get registered but never record.
 *
 * Config is read straight from `process.env` (via the GLOBAL_CONFIG keys)
 * because `ConfigService` does not exist yet at this point.
 */
import { config as loadDotenv } from 'dotenv';
import { NodeSDK } from '@opentelemetry/sdk-node';
import {
  BatchSpanProcessor,
  SpanProcessor,
} from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { PrometheusExporter } from '@opentelemetry/exporter-prometheus';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import {
  CompositePropagator,
  W3CTraceContextPropagator,
  W3CBaggagePropagator,
} from '@opentelemetry/core';
import { B3Propagator } from '@opentelemetry/propagator-b3';
import { SpanStatusCode } from '@opentelemetry/api';
import { GLOBAL_CONFIG } from './shared/constants/global-config.constant';

// In production Vault has already exported these (see docker-entrypoint.sh);
// locally they come from .env, which ConfigModule reads again later on.
loadDotenv();

const telemetryEndpoint = process.env[GLOBAL_CONFIG.TELEMETRY_ENDPOINT];

const spanProcessors: SpanProcessor[] = telemetryEndpoint
  ? [new BatchSpanProcessor(new OTLPTraceExporter({ url: telemetryEndpoint }))]
  : [];

const sdk = new NodeSDK({
  serviceName: process.env[GLOBAL_CONFIG.SERVICE_NAME],
  metricReaders: [
    new PrometheusExporter({
      port: Number(process.env[GLOBAL_CONFIG.PROMETHEUS_PORT] ?? 9000),
    }),
  ],
  spanProcessors,
  contextManager: new AsyncLocalStorageContextManager(),
  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-http': {
        responseHook: (span, response) => {
          const statusCode = (response as { statusCode?: number }).statusCode;
          if (statusCode && statusCode >= 400) {
            span.setStatus({
              code: SpanStatusCode.ERROR,
              message: `HTTP Status Code: ${statusCode}`,
            });
          }
        },
      },
      // Noisy and of little value here — the file reads happen at boot.
      '@opentelemetry/instrumentation-fs': { enabled: false },
    }),
  ],
  textMapPropagator: new CompositePropagator({
    propagators: [
      new W3CTraceContextPropagator(),
      new W3CBaggagePropagator(),
      new B3Propagator(),
    ],
  }),
});

sdk.start();

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    void sdk.shutdown().finally(() => process.exit(0));
  });
}
