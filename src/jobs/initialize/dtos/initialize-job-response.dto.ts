import { ApiProperty } from '@nestjs/swagger';
import { JobResponseDto } from '../../shared/dtos';
import { InitializeJobDocument } from '../initialize-job.schema';

export class InitializeJobResponseDto extends JobResponseDto {
  @ApiProperty({
    description: 'The id of the microservice being initialized',
    example: '507f1f77bcf86cd799439014',
    type: String,
  })
  service!: string;

  @ApiProperty({
    description: 'The id of the user who triggered the initialization',
    example: '507f1f77bcf86cd799439011',
    type: String,
  })
  triggeredBy!: string;

  @ApiProperty({
    description: 'The id of the template the microservice is built from',
    example: '507f1f77bcf86cd799439012',
    type: String,
  })
  template!: string;

  constructor(job: InitializeJobDocument) {
    super(job);
    this.service = InitializeJobResponseDto.serviceId(job.service)!;
    this.triggeredBy = String(job.triggeredBy);
    this.template = String(job.template);
  }
}
