import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { PodQueryDto } from './pod-query.dto';

export class PodLogStreamParamsDto extends PickType(PodQueryDto, [
  'namespace',
] as const) {
  @ApiProperty({
    description:
      'The exact pod to stream, as returned by GET /kubernetes/pods. A ' +
      'service usually has several pods, and each holds its own logs.',
    example: 'service-provisioning-platform-primary-6b7585db89-w69r4',
    type: String,
  })
  @IsString()
  @IsNotEmpty()
  podName!: string;

  @ApiProperty({
    description:
      'The container inside the pod. It matches the service name for the ' +
      'application container; sidecars such as `vault-agent` and ' +
      '`istio-proxy` are selectable too. Required because these pods run ' +
      'more than one container.',
    example: 'service-provisioning-platform',
    type: String,
  })
  @IsString()
  @IsNotEmpty()
  containerName!: string;
}
