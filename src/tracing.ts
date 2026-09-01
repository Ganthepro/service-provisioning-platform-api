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
