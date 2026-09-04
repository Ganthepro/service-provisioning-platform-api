import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { V1Pod } from '@kubernetes/client-node';
import type { V1PodList } from '@kubernetes/client-node';

export class PodResponseDto {
  @ApiProperty({
    description: 'The name of the pod',
    example: 'service-provisioning-platform-api-primary-74f6d58796-bnszp',
    type: String,
  })
  name!: string;

  @ApiProperty({
    description: 'The namespace the pod runs in',
    example: 'dev',
    type: String,
  })
  namespace!: string;

  @ApiPropertyOptional({
    description:
      'The service the pod belongs to, from its app.kubernetes.io/instance label',
    example: 'service-provisioning-platform',
    type: String,
  })
  serviceName?: string;

  @ApiProperty({
    description: 'The lifecycle phase of the pod',
    example: 'Running',
    type: String,
  })
  phase!: string;

  @ApiProperty({
    description:
      'Ready containers over total containers, as kubectl reports it',
    example: '2/2',
    type: String,
  })
  ready!: string;

  @ApiProperty({
    description: 'Total restarts summed across every container in the pod',
    example: 0,
    type: Number,
  })
  restarts!: number;

  @ApiProperty({
    description: 'The images each container in the pod is running',
    example: ['ghcr.io/example/billing-api:6.7', 'hashicorp/vault:1.19.0'],
    type: [String],
  })
  images!: string[];

  @ApiPropertyOptional({
    description: 'The node the pod is scheduled on, once it has been scheduled',
    example: 'kube-worker-home',
    type: String,
  })
  nodeName?: string;

  @ApiPropertyOptional({
    description: 'The cluster-internal IP, once one has been assigned',
    example: '10.42.0.31',
    type: String,
  })
  podIP?: string;

  @ApiPropertyOptional({
    description: 'When the kubelet started the pod',
    example: '2026-08-25T02:30:52.000Z',
    type: String,
  })
  startedAt?: Date;

  constructor(pod: V1Pod) {
    const containerStatuses = pod.status?.containerStatuses ?? [];
    const totalContainers =
      containerStatuses.length || (pod.spec?.containers?.length ?? 0);

    this.name = pod.metadata?.name ?? '';
    this.namespace = pod.metadata?.namespace ?? '';
    // Helm sets this on every chart-managed pod; it is a label, not an annotation.
    this.serviceName = pod.metadata?.labels?.['app.kubernetes.io/instance'];
    this.phase = pod.status?.phase ?? 'Unknown';
    this.ready = `${containerStatuses.filter((c) => c.ready).length}/${totalContainers}`;
    this.restarts = containerStatuses.reduce(
      (total, container) => total + (container.restartCount ?? 0),
      0,
    );
    this.images = (pod.spec?.containers ?? []).map(
      (container) => container.image ?? '',
    );
    this.nodeName = pod.spec?.nodeName;
    this.podIP = pod.status?.podIP;
    this.startedAt = pod.status?.startTime;
  }
}

export class PodPageMetaDto {
  @ApiProperty({
    description: 'How many pods this page holds',
    example: 5,
    type: Number,
  })
  count!: number;

  @ApiPropertyOptional({
    description:
      'Opaque cursor for the next page. Pass it back as the `continue` query ' +
      'parameter. Absent means this was the last page. Tokens expire after ' +
      'roughly 5 minutes, after which the API server answers 410 Gone and the ' +
      'walk has to restart from the first page.',
    example: 'eyJ2IjoibWV0YS5rOHMuaW8vdjEiLCJydiI6MTIzNH0',
    type: String,
  })
  continue?: string;

  @ApiPropertyOptional({
    description:
      'Pods left after this page. The API server omits it when it cannot be ' +
      'determined, so treat an absent value as unknown rather than as zero.',
    example: 25,
    type: Number,
  })
  remainingItemCount?: number;

  @ApiProperty({
    description:
      'Whether another page follows — that is, whether a cursor was returned',
    example: true,
    type: Boolean,
  })
  hasMore!: boolean;

  constructor(
    count: number,
    continueToken?: string,
    remainingItemCount?: number,
  ) {
    this.count = count;
    this.continue = continueToken ? continueToken : undefined;
    this.remainingItemCount = remainingItemCount;
    this.hasMore = Boolean(continueToken);
  }
}

export class PaginatedPodResponseDto {
  @ApiProperty({
    description: 'The pods on this page',
    type: PodResponseDto,
    isArray: true,
  })
  data!: PodResponseDto[];

  @ApiProperty({
    description: 'Cursor metadata for walking to the next page',
    type: PodPageMetaDto,
  })
  meta!: PodPageMetaDto;

  constructor(podList: V1PodList) {
    this.data = (podList.items ?? []).map((pod) => new PodResponseDto(pod));
    this.meta = new PodPageMetaDto(
      this.data.length,
      podList.metadata?._continue,
      podList.metadata?.remainingItemCount,
    );
  }
}
