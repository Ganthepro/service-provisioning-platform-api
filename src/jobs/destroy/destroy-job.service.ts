import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DestroyJob, DestroyJobDocument } from './destroy-job.schema';
import { CreateDestroyJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobDocument } from '../shared/job.schema';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';

@Injectable()
export class DestroyJobService {
  constructor(
    @InjectModel(DestroyJob.name)
    private readonly destroyJobModel: Model<JobDocument>,
    private readonly jobTriggerService: JobTriggerService,
  ) {}

  async trigger(dto: CreateDestroyJobDto): Promise<DestroyJobDocument> {
    return this.jobTriggerService.trigger<DestroyJobDocument>(
      this.destroyJobModel,
      {
        type: JobType.Destroy,
        serviceName: dto.serviceName,
      },
      {
        serviceName: dto.serviceName,
      },
    );
  }

  /** Applies the status the destroy pipeline reported. */
  async updateStatus(id: string, status: Status, buildNumber?: number): Promise<DestroyJobDocument> {
    return this.jobTriggerService.update<DestroyJobDocument>(
      this.destroyJobModel,
      id,
      { status, buildNumber },
    );
  }
}
