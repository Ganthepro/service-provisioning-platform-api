import { ApiProperty } from '@nestjs/swagger';
import { JobResponseDto } from '../../shared/dtos';
import { BuildJobDocument } from '../build-job.schema';

export class BuildJobResponseDto extends JobResponseDto {
  @ApiProperty({
    description: 'The id of the microservice being built',
    example: '507f1f77bcf86cd799439014',
    type: String,
  })
  service!: string;

  @ApiProperty({
    description: 'The version being built',
    example: '1.4.2',
    type: String,
  })
  version!: string;

  @ApiProperty({
    description: 'The git branch being built',
    example: 'main',
    type: String,
  })
  branch!: string;

  constructor(job: BuildJobDocument) {
    super(job);
    this.service = BuildJobResponseDto.serviceId(job.service)!;
    this.version = job.version;
    this.branch = job.branch;
  }
}
