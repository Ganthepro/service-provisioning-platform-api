import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DeployJob, DeployJobDocument } from './deploy-job.schema';
import { CreateDeployJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobDocument } from '../shared/job.schema';
import { JobType } from '../enums/job-type.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { Status } from 'src/shared/enum/status.enum';

@Injectable()
export class DeployJobService {
  constructor(
    @InjectModel(DeployJob.name)
    private readonly deployJobModel: Model<JobDocument>,
    private readonly jobTriggerService: JobTriggerService,
    private readonly microservicesService: MicroservicesService,
  ) {}

  async findOne(id: string): Promise<DeployJobDocument> {
    return this.jobTriggerService.findOne<DeployJobDocument>(
      this.deployJobModel,
      id,
    );
  }

  async trigger(dto: CreateDeployJobDto): Promise<DeployJobDocument> {
    const service = await this.microservicesService.findOne({
      _id: dto.service,
    });
    return this.jobTriggerService.trigger<DeployJobDocument>(
      this.deployJobModel,
      {
        type: JobType.Deploy,
        serviceName: service.name,
        service: dto.service,
        triggeredBy: dto.deployedBy,
        targetEnv: dto.targetEnv,
        version: dto.version,
        digest: dto.digest,
      },
      {
        serviceName: service.name,
        packageVersion: dto.version,
        packageDigest: dto.digest,
        environment: dto.targetEnv,
      },
    );
  }

  /** Applies the status the deploy pipeline reported. */
  async updateStatus(
    id: string,
    status: Status,
    buildNumber?: number,
  ): Promise<DeployJobDocument> {
    return this.jobTriggerService.update<DeployJobDocument>(
      this.deployJobModel,
      id,
      { status, buildNumber },
    );
  }
}
