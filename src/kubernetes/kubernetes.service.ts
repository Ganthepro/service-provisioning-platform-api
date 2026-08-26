import {
    GoneException,
    HttpException,
    HttpStatus,
    Injectable,
    InternalServerErrorException,
    Logger,
    OnModuleInit,
    ServiceUnavailableException,
} from '@nestjs/common';
import { KubeConfig, CoreV1Api, ApiException, Watch } from '@kubernetes/client-node';
import { Environment } from 'src/shared/enum/environment.enum';
import type { CoreV1Event } from '@kubernetes/client-node';
import { Log } from '@kubernetes/client-node';
import {
    PaginatedPodResponseDto,
    PodEventResponseDto,
} from './dtos';
import Stream from 'node:stream';

@Injectable()
export class KubernetesService implements OnModuleInit {
    private readonly logger = new Logger(KubernetesService.name);
    private kubeConfig: KubeConfig;
    private watch: Watch
    private log: Log;

    constructor() {
        this.kubeConfig = new KubeConfig();
        this.watch = new Watch(this.kubeConfig);
        this.log = new Log(this.kubeConfig);
    }

    onModuleInit() {
        try {
            this.kubeConfig.loadFromDefault();
        } catch (error) {
            this.logger.error(
                `Could not load the Kubernetes config: ${String(error)}`,
            );
            throw error;
        }
    }

    async streamPodLogs(
        namespace: Environment,
        podName: string,
        serviceName: string,
        onData: (data: string) => void,
        onError: (err: Error) => void,
    ): Promise<AbortController> {
        const logStream = new Stream.PassThrough();
        logStream.on('pipe', (source: Stream.Readable) => {
            source.on('error', (err: Error) => {
                if (err.name === 'AbortError') return;
                onError(err);
            });
        });
        logStream.on('data', (chunk) => {
            onData(chunk.toString());
        });
        logStream.on('error', (err) => {
            onError(err);
        });

        try {
            const req = await this.log.log(namespace, podName, serviceName, logStream, {
                follow: true,
                tailLines: 50,
                pretty: true,
                timestamps: true,
            });

            req.signal.addEventListener('abort', () => {
                logStream.end();
            });
            return req;
        } catch (error) {
            this.logger.error(
                `Could not stream logs for '${podName}' in '${namespace}': ${String(error)}`,
            );
            throw this.toHttpException(error, namespace);
        }
    }

    async watchPodEvents(
        namespace: Environment,
        serviceName: string,
        onEvent: (phase: string, event: PodEventResponseDto) => void,
        onError: (err: Error) => void,
    ): Promise<AbortController> {
        const controller = new AbortController();
        const path = `/api/v1/namespaces/${namespace}/events`;
        const podPrefix = `${serviceName}-primary-`;
        let resourceVersion: string | undefined;

        const connect = async (): Promise<void> => {
            if (controller.signal.aborted) return;
            let request: AbortController;
            try {
                request = await this.watch.watch(
                    path,
                    {
                        fieldSelector: 'involvedObject.kind=Pod',
                        ...(resourceVersion ? { resourceVersion } : {}),
                    },
                    (phase: string, event: CoreV1Event) => {
                        resourceVersion = event.metadata?.resourceVersion ?? resourceVersion;
                        if (!event.involvedObject?.name?.startsWith(podPrefix)) return;
                        onEvent(
                            phase,
                            new PodEventResponseDto(event, new Date()),
                        );
                    },
                    (error: unknown) => {
                        if (controller.signal.aborted) return;
                        if (isExpiredCursor(error)) {
                            resourceVersion = undefined;
                            void connect();
                            return;
                        }
                        if (isIdleClose(error)) {
                            void connect();
                            return;
                        }
                        onError(this.toHttpException(error, namespace));
                    },
                );
            } catch (error) {
                onError(this.toHttpException(error, namespace));
                return;
            }
            if (controller.signal.aborted) {
                request.abort();
                return;
            }
            controller.signal.addEventListener('abort', () => request.abort(), {
                once: true,
            });
        };

        await connect();
        return controller;
    }

    async getPaginatedPods(
        namespace: Environment,
        limit: number,
        serviceName?: string,
        continueToken?: string,
    ): Promise<PaginatedPodResponseDto> {
        try {
            const k8sApi = this.kubeConfig.makeApiClient(CoreV1Api);
            const podList = await k8sApi.listNamespacedPod({
                namespace,
                limit,
                labelSelector: serviceName ? `app.kubernetes.io/instance=${serviceName}` : undefined,
                ...(continueToken ? { _continue: continueToken } : {}),
            });
            return new PaginatedPodResponseDto(podList);
        } catch (error) {
            throw this.toHttpException(error, namespace);
        }
    }

    private toHttpException(error: unknown, namespace: string): HttpException {
        if (error instanceof ApiException) {
            const gone: number = HttpStatus.GONE;
            if (error.code === gone) {
                return new GoneException(
                    'The pagination cursor has expired. Request the first page again.',
                );
            }
            const message = this.statusMessage(error) ?? error.message;
            const status =
                error.code >= 400 && error.code <= 599
                    ? error.code
                    : HttpStatus.BAD_GATEWAY;
            return new HttpException(`Kubernetes API error: ${message}`, status);
        }
        if (error instanceof TypeError) {
            this.logger.error(
                `Could not reach the cluster for namespace '${namespace}': ${error.message}`,
            );
            return new ServiceUnavailableException(
                'Could not reach the Kubernetes cluster',
            );
        }
        return new InternalServerErrorException(
            `Failed to list pods in '${namespace}': ${String(error)}`,
        );
    }

    private statusMessage(error: ApiException<unknown>): string | undefined {
        const body: unknown =
            typeof error.body === 'string' ? safeParse(error.body) : error.body;
        if (body && typeof body === 'object' && 'message' in body) {
            const { message } = body as { message?: unknown };
            if (typeof message === 'string') return message;
        }
        return undefined;
    }
}

function isIdleClose(error: unknown): boolean {
    if (error === null || error === undefined) return true;
    return (
        typeof error === 'object' &&
        'name' in error &&
        (error as { name?: unknown }).name === 'TimeoutError'
    );
}

function isExpiredCursor(error: unknown): boolean {
    const gone: number = HttpStatus.GONE;
    return (
        typeof error === 'object' &&
        error !== null &&
        'statusCode' in error &&
        (error as { statusCode?: unknown }).statusCode === gone
    );
}

function safeParse(value: string): unknown {
    try {
        return JSON.parse(value);
    } catch {
        return undefined;
    }
}
