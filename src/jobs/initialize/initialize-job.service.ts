import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { InitializeJob, InitializeJobDocument } from './initialize-job.schema';
import { CreateInitializeJobDto, UpdateInitializeJobStatusDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobDocument } from '../shared/job.schema';
import { JobType } from '../enums/job-type.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { TemplatesService } from 'src/templates/templates.service';
import { Status } from 'src/shared/enum/status.enum';
import { isNotEmpty } from 'class-validator';

@Injectable()
export class InitializeJobService {
    private readonly logger = new Logger(InitializeJobService.name);

    constructor(
        @InjectModel(InitializeJob.name)
        private readonly initializeJobModel: Model<JobDocument>,
        private readonly jobTriggerService: JobTriggerService,
        private readonly microservicesService: MicroservicesService,
        private readonly templatesService: TemplatesService,
    ) { }

    async trigger(dto: CreateInitializeJobDto): Promise<InitializeJobDocument> {
        // The pipeline clones by template name, so resolve the id the caller sent.
        const template = await this.templatesService.findOne({
            _id: dto.templateId,
        });
        const microservice = await this.microservicesService.create({
            name: dto.serviceName,
            createdBy: dto.createdBy,
            template: dto.templateId,
        });
        try {
            return await this.jobTriggerService.trigger<InitializeJobDocument>(
                this.initializeJobModel,
                {
                    type: JobType.Initialize,
                    serviceName: dto.serviceName,
                    service: microservice.id,
                    triggeredBy: dto.createdBy,
                    template: dto.templateId,
                },
                {
                    serviceName: dto.serviceName,
                    template: template.name,
                },
            );
        } catch (error) {
            await this.microservicesService.delete({ _id: microservice.id });
            throw error;
        }
    }

    async updateStatus(
        id: string,
        updateInitializeJobStatusDto: UpdateInitializeJobStatusDto,
    ): Promise<InitializeJobDocument> {
        const status = updateInitializeJobStatusDto.status;
        const job = await this.jobTriggerService.update<InitializeJobDocument>(
            this.initializeJobModel,
            id,
            { status },
        );

        if (status === Status.Failure) {
            try {
                await this.microservicesService.delete({ name: job.serviceName });
            } catch (error) {
                this.logger.warn(
                    `Could not remove microservice '${job.serviceName}' after a failed initialize job: ${String(error)}`,
                );
            }
        } else if (status === Status.Success) {
            if (!isNotEmpty(updateInitializeJobStatusDto.sourceRepoUrl)
                || !isNotEmpty(updateInitializeJobStatusDto.configRepoUrl)) {
                throw new BadRequestException('sourceRepoUrl and configRepoUrl must be provided');
            }
            try {
                await this.microservicesService.update(
                    { name: job.serviceName },
                    {
                        sourceRepoUrl: updateInitializeJobStatusDto.sourceRepoUrl,
                        configRepoUrl: updateInitializeJobStatusDto.configRepoUrl
                    },
                );
            } catch (error) {
                this.logger.warn(
                    `Could not update microservice '${job.serviceName}' after a successful initialize job: ${String(error)}`,
                );
            }

        }

        return job;
    }
}
