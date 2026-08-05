import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DestroyJob, DestroyJobDocument } from './destroy-job.schema';
import { CreateDestroyJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobDocument } from '../shared/job.schema';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';

@Injectable()
export class DestroyJobService {
  private readonly logger = new Logger(DestroyJobService.name);

  constructor(
    @InjectModel(DestroyJob.name)
    private readonly destroyJobModel: Model<JobDocument>,
    private readonly jobTriggerService: JobTriggerService,
    private readonly microservicesService: MicroservicesService,
  ) {}

  async findOne(id: string): Promise<DestroyJobDocument> {
    return this.jobTriggerService.findOne<DestroyJobDocument>(
      this.destroyJobModel,
      id,
    );
  }

  async trigger(dto: CreateDestroyJobDto): Promise<DestroyJobDocument> {
    const service = await this.microservicesService.findOne({
      _id: dto.microserviceId,
    });
    return this.jobTriggerService.trigger<DestroyJobDocument>(
      this.destroyJobModel,
      {
        type: JobType.Destroy,
        serviceName: service.name,
      },
      {
        serviceName: service.name,
      },
    );
  }

  /** Applies the status the destroy pipeline reported. */
  async updateStatus(
    id: string,
    status: Status,
    buildNumber?: number,
  ): Promise<DestroyJobDocument> {
    const destroyJob = await this.jobTriggerService.update<DestroyJobDocument>(
      this.destroyJobModel,
      id,
      { status, buildNumber },
    );
    if (status === Status.Success) {
      try {
        await this.microservicesService.delete({
          name: destroyJob.serviceName,
        });
      } catch (error) {
        this.logger.error(
          `Failed to delete microservice ${destroyJob.serviceName} after successful destroy job ${destroyJob.id}: ${String(error)}`,
        );
      }
    }
    return destroyJob;
  }
}
