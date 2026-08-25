import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { CoreV1Event, V1Pod } from '@kubernetes/client-node';

export class PodEventResponseDto {
  @ApiProperty({
    description: 'The pod this event concerns',
    example: 'service-provisioning-platform-primary-6b7585db89-w69r4',
    type: String,
  })
  pod!: string;

  @ApiProperty({
    description: 'Event severity as the cluster classifies it',
    example: 'Warning',
    enum: ['Normal', 'Warning'],
  })
  type!: string;

  @ApiProperty({
    description: 'Short machine-readable reason for the transition',
    example: 'Unhealthy',
    type: String,
  })
  reason!: string;

  @ApiProperty({
    description:
      'How long ago the event last fired, formatted the way kubectl does. ' +
      'Repeated events read as "3m (x5 over 31m)".',
    example: '31m',
    type: String,
  })
  age!: string;

  @ApiProperty({
    description: 'The component that reported the event',
    example: 'kubelet',
    type: String,
  })
  from!: string;

  @ApiPropertyOptional({
    description: 'The node the reporting component runs on, when it reports one',
    example: 'kube-worker-home',
    type: String,
  })
  host?: string;

  @ApiProperty({
    description:
      'The event message, prefixed with the container it concerns when the ' +
      'event names one — matching the message column of kubectl describe.',
    example:
      'spec.containers{vault-agent}: Container image "hashicorp/vault:1.19.0" already present on machine',
    type: String,
  })
  message!: string;

  @ApiProperty({
    description: 'How many times this event has fired',
    example: 1,
    type: Number,
  })
  count!: number;

  @ApiPropertyOptional({
    description: 'When this event first fired',
    example: '2026-08-25T08:26:15.000Z',
    type: String,
  })
  firstSeen?: Date;

  @ApiPropertyOptional({
    description: 'When this event most recently fired',
    example: '2026-08-25T08:26:15.000Z',
    type: String,
  })
  lastSeen?: Date;

  constructor(event: CoreV1Event, now: Date) {
    const fieldPath = event.involvedObject?.fieldPath;
    const message = (event.message ?? '').trim();

    this.pod = event.involvedObject?.name ?? '';
    this.type = event.type ?? 'Normal';
    this.reason = event.reason ?? '';
    this.from = event.source?.component ?? event.reportingComponent ?? '';
    this.host = event.source?.host ?? event.reportingInstance ?? undefined;
    this.message = fieldPath ? `${fieldPath}: ${message}` : message;
    this.count = event.count ?? 1;
    this.firstSeen = event.firstTimestamp ?? undefined;
    this.lastSeen =
      event.lastTimestamp ?? event.eventTime ?? event.firstTimestamp ?? undefined;
    this.age = formatAge(this.lastSeen, this.firstSeen, this.count, now);
  }
}

export class PodEventsResponseDto {
  @ApiProperty({
    description: 'The name of the pod these events concern',
    example: 'service-provisioning-platform-primary-6b7585db89-w69r4',
    type: String,
  })
  pod!: string;

  @ApiProperty({
    description: 'The namespace the pod runs in',
    example: 'dev',
    type: String,
  })
  namespace!: string;

  @ApiPropertyOptional({
    description:
      'The pod UID the events were matched on. Events are tied to a pod ' +
      'instance, so a rollout gives the replacement pod a fresh UID and an ' +
      'empty event list until the kubelet reports on it.',
    example: '8b2b0c59-aac2-466b-b5dd-baef65983638',
    type: String,
  })
  uid?: string;

  @ApiProperty({
    description:
      'The events for this pod, oldest first. Empty when the pod has been ' +
      'running longer than the cluster event retention window (one hour by ' +
      'default), which is not an error.',
    type: PodEventResponseDto,
    isArray: true,
  })
  events!: PodEventResponseDto[];

  constructor(pod: V1Pod, events: CoreV1Event[], now: Date) {
    this.pod = pod.metadata?.name ?? '';
    this.namespace = pod.metadata?.namespace ?? '';
    this.uid = pod.metadata?.uid;
    this.events = [...events]
      .sort((a, b) => eventOrder(a) - eventOrder(b))
      .map((event) => new PodEventResponseDto(event, now));
  }
}

function eventOrder(event: CoreV1Event): number {
  const stamp =
    event.firstTimestamp ?? event.eventTime ?? event.lastTimestamp ?? undefined;
  return stamp ? new Date(stamp).getTime() : 0;
}

function formatAge(
  lastSeen: Date | undefined,
  firstSeen: Date | undefined,
  count: number,
  now: Date,
): string {
  if (!lastSeen) return '<unknown>';
  const age = humanDuration(now.getTime() - new Date(lastSeen).getTime());
  if (count > 1 && firstSeen) {
    const over = humanDuration(now.getTime() - new Date(firstSeen).getTime());
    return `${age} (x${count} over ${over})`;
  }
  return age;
}

function humanDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < -1) return '<invalid>';
  if (seconds < 0) return '0s';
  if (seconds < 60 * 2) return `${seconds}s`;

  const minutes = Math.floor(ms / 60000);
  if (minutes < 10) {
    const s = seconds % 60;
    return s === 0 ? `${minutes}m` : `${minutes}m${s}s`;
  }
  if (minutes < 60 * 3) return `${minutes}m`;

  const hours = Math.floor(ms / 3600000);
  if (hours < 8) {
    const m = minutes % 60;
    return m === 0 ? `${hours}h` : `${hours}h${m}m`;
  }
  if (hours < 48) return `${hours}h`;

  const days = Math.floor(hours / 24);
  if (hours < 24 * 8) {
    const h = hours % 24;
    return h === 0 ? `${days}d` : `${days}d${h}h`;
  }
  if (hours < 24 * 365 * 2) return `${days}d`;

  const years = Math.floor(days / 365);
  if (hours < 24 * 365 * 8) {
    const d = days % 365;
    return d === 0 ? `${years}y` : `${years}y${d}d`;
  }
  return `${years}y`;
}
