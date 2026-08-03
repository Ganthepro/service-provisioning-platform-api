import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { JobDocument } from '../job.schema';
import { MicroserviceDocument } from 'src/microservices/microservices.schema';
import { PaginatedResponse } from 'src/shared/pagination/dtos';
import { Status } from 'src/shared/enum/status.enum';
import { JobType } from '../../enums/job-type.enum';
import { ConfigService } from '@nestjs/config';
import { GLOBAL_CONFIG } from 'src/shared/constants/global-config.constant';

const configService = new ConfigService();

/** The fields every job type shares. Per-type DTOs extend this. */
export class JobResponseDto {
  @ApiProperty({
    description: 'The unique identifier of the job',
    example: '507f1f77bcf86cd799439013',
    type: String,
  })
  _id!: string;

  @ApiProperty({
    description: 'The kind of pipeline this job ran',
    enum: JobType,
    example: JobType.Deploy,
  })
  type!: JobType;

  @ApiProperty({
    description: 'The status of the job',
    enum: Status,
    example: Status.Success,
  })
  status!: Status;

  @ApiProperty({
    description: 'The name of the microservice the job acts on',
    example: 'billing-api',
    type: String,
  })
  serviceName!: string;

  @ApiPropertyOptional({
    description: 'The build number of the job, once Jenkins has queued it',
    example: 42,
    type: Number,
  })
  buildNumber?: number;

  @ApiProperty({
    description: 'The timestamp when the job was created',
    example: Date.now().toString(),
    type: String,
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Job URL',
    example: 'https://jenkins.example.com/job/deploy/42',
    type: String,
  })
  jobUrl!: string;

  constructor(job: JobDocument) {
    this._id = String(job.id);
    this.type = job.type;
    this.status = job.status;
    this.serviceName = job.serviceName;
    this.buildNumber = job.buildNumber;
    this.createdAt = job.createdAt;
    // The Jenkins job name is the JobType value verbatim.
    this.jobUrl = `${configService.get(GLOBAL_CONFIG.JENKINS_URL)}/job/${job.type}/${job.buildNumber}`;
  }

  /**
   * `service` is a raw ObjectId on some read paths and a populated document on
   * others; destroy jobs have no such field at all. Shared by the per-type DTOs.
   */
  protected static serviceId(service: unknown): string | undefined {
    if (!service) return undefined;
    if (service instanceof Types.ObjectId) return service.toString();
    return String((service as MicroserviceDocument)._id);
  }
}

export class PaginatedJobResponseDto extends PaginatedResponse(JobResponseDto) {
  constructor(
    jobs: JobDocument[],
    total: number,
    pageSize: number,
    currentPage: number,
  ) {
    const jobDtos = jobs.map((job) => new JobResponseDto(job));
    super(jobDtos, total, pageSize, currentPage);
  }
}
