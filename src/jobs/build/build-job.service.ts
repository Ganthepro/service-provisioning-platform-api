import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BuildJob, BuildJobDocument } from './build-job.schema';
import { CreateBuildJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobDocument } from '../shared/job.schema';
import { JobType } from '../enums/job-type.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { Status } from 'src/shared/enum/status.enum';

@Injectable()
export class BuildJobService {
  constructor(
    @InjectModel(BuildJob.name)
    private readonly buildJobModel: Model<JobDocument>,
    private readonly jobTriggerService: JobTriggerService,
    private readonly microservicesService: MicroservicesService,
  ) {}

  async findOne(id: string): Promise<BuildJobDocument> {
    return this.jobTriggerService.findOne<BuildJobDocument>(
      this.buildJobModel,
      id,
    );
  }

  async trigger(dto: CreateBuildJobDto): Promise<BuildJobDocument> {
    const service = await this.microservicesService.findOne({
      _id: dto.microserviceId,
    });
    return this.jobTriggerService.trigger<BuildJobDocument>(
      this.buildJobModel,
      {
        type: JobType.Build,
        serviceName: service.name,
        service: dto.microserviceId,
        version: dto.version,
        branch: dto.branch,
      },
      {
        serviceName: service.name,
        packageVersion: dto.version,
        gitBranch: dto.branch,
      },
    );
  }

  /** Applies the status the build pipeline reported. */
  async updateStatus(
    id: string,
    status: Status,
    buildNumber?: number,
  ): Promise<BuildJobDocument> {
    return this.jobTriggerService.update<BuildJobDocument>(
      this.buildJobModel,
      id,
      { status, buildNumber },
    );
  }
}
