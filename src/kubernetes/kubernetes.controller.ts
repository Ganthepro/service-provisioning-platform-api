import { Controller, Get, HttpStatus, Injectable, MessageEvent, Param, Query, Sse } from '@nestjs/common';
import { KubernetesService } from './kubernetes.service';
import {
    PaginatedPodResponseDto,
    PodEventQueryDto,
    PodEventsResponseDto,
    PodLogParamsDto,
    PodLogStreamParamsDto,
    PodQueryDto,
} from './dtos';
import { ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { Observable } from 'rxjs';

@Controller('kubernetes')
@Injectable()
export class KubernetesController {
    constructor(private readonly kubernetesService: KubernetesService) { }

    @Get('pods')
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Successfully retrieved paginated pods',
        type: PaginatedPodResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Bad request. Invalid query parameters.',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Namespace not found.',
    })
    @ApiResponse({
        status: HttpStatus.SERVICE_UNAVAILABLE,
        description:
            'Service unavailable. Could not connect to the Kubernetes cluster.',
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error.',
    })
    async getPods(@Query() query: PodQueryDto): Promise<PaginatedPodResponseDto> {
        return await this.kubernetesService.getPaginatedPods(
            query.namespace,
            query.limit,
            query.serviceName,
            query.continue,
        );
    }

    @Sse('pods/:namespace/:serviceName/events')
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Successfully subscribed to pod events',
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Bad request. Invalid query parameters.',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Namespace not found.',
    })
    @ApiResponse({
        status: HttpStatus.SERVICE_UNAVAILABLE,
        description: 'Service unavailable. Could not connect to the Kubernetes cluster.',
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error.',
    })
    watchPodEvents(@Param() params: PodLogParamsDto): Observable<MessageEvent> {
        return new Observable((subscriber) => {
            let request: AbortController | undefined;
            let unsubscribed = false;
            void this.kubernetesService
                .watchPodEvents(
                    params.namespace,
                    params.serviceName,
                    (phase, event) => {
                        subscriber.next({ data: { phase, event } });
                    },
                    (err) => {
                        subscriber.error(err);
                    },
                )
                .then((req) => {
                    request = req;
                    if (unsubscribed) request.abort();
                });
            return () => {
                unsubscribed = true;
                request?.abort();
            };
        });
    }

    @Sse('pods/:namespace/:podName/:containerName/logs')
    @ApiResponse({
        status: HttpStatus.OK,
        description:
            'Subscribed to the container log stream. Emits the last 50 lines, ' +
            'then follows. Each message is `{ log: string }` with RFC3339 ' +
            'timestamps prefixed on every line.',
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Bad request. Invalid path parameters.',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Pod or container not found in that namespace.',
    })
    @ApiResponse({
        status: HttpStatus.SERVICE_UNAVAILABLE,
        description:
            'Service unavailable. Could not connect to the Kubernetes cluster.',
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error.',
    })
    streamPodLogs(
        @Param() params: PodLogStreamParamsDto,
    ): Observable<MessageEvent> {
        return new Observable((subscriber) => {
            let request: AbortController | undefined;
            let unsubscribed = false;
            void this.kubernetesService
                .streamPodLogs(
                    params.namespace,
                    params.podName,
                    params.containerName,
                    (log) => {
                        subscriber.next({ data: log });
                    },
                    (err) => {
                        subscriber.error(err);
                    },
                )
                .then((req) => {
                    request = req;
                    if (unsubscribed) request.abort();
                })
                .catch((err) => {
                    subscriber.error(err);
                });
            return () => {
                unsubscribed = true;
                request?.abort();
            };
        });
    }
}
