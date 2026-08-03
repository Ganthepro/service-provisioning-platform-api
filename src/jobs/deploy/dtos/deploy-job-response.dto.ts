import { ApiProperty } from '@nestjs/swagger';
import { Environment } from 'src/shared/enum/environment.enum';
import { JobResponseDto } from '../../shared/dtos';
import { DeployJobDocument } from '../deploy-job.schema';

export class DeployJobResponseDto extends JobResponseDto {
  @ApiProperty({
    description: 'The id of the microservice being deployed',
    example: '507f1f77bcf86cd799439014',
    type: String,
  })
  service!: string;

  @ApiProperty({
    description: 'The id of the user who triggered the deployment',
    example: '507f1f77bcf86cd799439011',
    type: String,
  })
  triggeredBy!: string;

  @ApiProperty({
    description: 'The environment the deployment targets',
    enum: Environment,
    example: Environment.Development,
  })
  targetEnv!: Environment;

  @ApiProperty({
    description: 'The version being deployed',
    example: '1.4.2',
    type: String,
  })
  version!: string;

  @ApiProperty({
    description: 'The image digest being deployed',
    example:
      'sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03',
    type: String,
  })
  digest!: string;

  constructor(job: DeployJobDocument) {
    super(job);
    // Required on the discriminator, so no absence handling is needed here —
    // only the populated-vs-raw-ref distinction.
    this.service = DeployJobResponseDto.serviceId(job.service)!;
    this.triggeredBy = String(job.triggeredBy);
    this.targetEnv = job.targetEnv;
    this.version = job.version;
    this.digest = job.digest;
  }
}
