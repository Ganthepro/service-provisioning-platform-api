import { BadRequestException, Injectable, InternalServerErrorException, Logger, NotFoundException } from "@nestjs/common";
import { Job, JobDocument } from "./job.schema";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Error, FilterQuery, UpdateQuery, QueryOptions } from "mongoose";
import {
    CreateBuildJobDto,
    CreateDeployJobDto,
    CreateDestroyJobDto,
    CreateInitializeJobDto,
    JobQueryDto,
    PaginatedJobResponseDto,
} from "./dtos";
import { JenkinsJobParams, JobParams } from "./interfaces";
import { JobType } from "./enums/job-type.enum";
import { PaginationFeatures } from "src/shared/pagination/pagination-features";
import { JenkinsService } from "src/jenkins/jenkins.service";
import { MicroservicesService } from "src/microservices/microservices.service";
import { TemplatesService } from "src/templates/templates.service";
import { Status } from "src/shared/enum/status.enum";

type PersistedJob = Pick<JobDocument, 'id' | keyof Job>;

type JobInput = Omit<Partial<Job>, 'service' | 'triggeredBy' | 'template'> & {
    service?: string;
    triggeredBy?: string;
    template?: string;
};

@Injectable()
export class JobService {
    private readonly logger = new Logger(JobService.name);

    constructor(
        @InjectModel(Job.name)
        private readonly jobModel: Model<JobDocument>,
        private readonly jenkinsService: JenkinsService,
        private readonly microservicesService: MicroservicesService,
        private readonly templatesService: TemplatesService,
    ) { }

    async triggerDeploy(dto: CreateDeployJobDto): Promise<PersistedJob> {
        const service = await this.microservicesService.findOne({ _id: dto.service });
        return this.trigger(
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
                packageName: service.name,
                packageVersion: dto.version,
                packageDigest: dto.digest,
                environment: dto.targetEnv,
            },
        );
    }

    async triggerBuild(dto: CreateBuildJobDto): Promise<PersistedJob> {
        const service = await this.microservicesService.findOne({ _id: dto.microserviceId });
        return this.trigger(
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

    async triggerInitialize(dto: CreateInitializeJobDto): Promise<PersistedJob> {
        // The pipeline clones by template name, so resolve the id the caller sent.
        const template = await this.templatesService.findOne({ _id: dto.templateId });
        // Initialize owns the microservice record: create it up front so the job can
        // reference it, and remove it again if the run never reaches Jenkins.
        const microservice = await this.microservicesService.create({
            name: dto.serviceName,
            createdBy: dto.createdBy,
            template: dto.templateId,
        });
        try {
            return await this.trigger(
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

    async triggerDestroy(dto: CreateDestroyJobDto): Promise<PersistedJob> {
        return this.trigger(
            {
                type: JobType.Destroy,
                serviceName: dto.serviceName,
            },
            {
                serviceName: dto.serviceName,
            },
        );
    }

    private async trigger(job: JobInput, params: JobParams): Promise<PersistedJob> {
        let created = await this.create(job);
        try {
            const jenkinsParams: JenkinsJobParams = { ...params, jobId: created.id };
            const buildNumber = await this.jenkinsService.triggerJob(created.type, jenkinsParams);
            created = await this.update({ _id: created.id }, { buildNumber, status: Status.Running }, { new: true });
        } catch (error) {
            await this.delete({ _id: created.id });
            throw error;
        }
        return created;
    }

    /**
     * Applies the status a pipeline reported. A failed initialize run means the
     * microservice it was provisioning never came into existence, so the record
     * created up front is removed; the Job itself is kept as failure history.
     */
    async updateStatus(id: string, status: Status): Promise<PersistedJob> {
        const job = await this.update({ _id: id }, { status }, { new: true });

        if (job.type === JobType.Initialize && status === Status.Failure) {
            try {
                // `serviceName` is unique on Microservice, so it identifies the record
                // without having to unpick the populated `service` ref.
                await this.microservicesService.delete({ name: job.serviceName });
            } catch (error) {
                // Cleanup finding nothing must not fail the callback — the pipeline
                // only needs to know its status was recorded.
                this.logger.warn(
                    `Could not remove microservice '${job.serviceName}' after a failed initialize job: ${String(error)}`,
                );
            }
        }

        return job;
    }

    async create(job: JobInput): Promise<PersistedJob> {
        try {
            const created = await this.jobModel.create(job);
            return await created.populate('service');
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async update(
        filter: FilterQuery<JobDocument>,
        update: UpdateQuery<JobDocument>,
        options: QueryOptions<JobDocument> = { new: true },
    ): Promise<PersistedJob> {
        try {
            // Populate so callers can read `service.name`; the raw ref is just an ObjectId.
            const updatedJob = await this.jobModel.findOneAndUpdate(
                filter,
                update,
                options,
            ).populate('service').orFail();
            return updatedJob;
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Job not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findOne(
        filter: FilterQuery<JobDocument>,
    ): Promise<PersistedJob> {
        try {
            return await this.jobModel.findOne(filter).populate('service').orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Job not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findPaginated(
        query: JobQueryDto,
    ): Promise<PaginatedJobResponseDto> {
        try {
            const features = new PaginationFeatures<JobDocument>(
                this.jobModel.find(),
                query,
            )
                .filter()
                .pagination()
                .sorting()
                .populate({ path: 'service' });
            const jobs = await features.mongooseQuery;
            const total = await features.total;
            return new PaginatedJobResponseDto(
                jobs,
                total,
                query.limit,
                query.page,
            );
        } catch (error) {
            throw new InternalServerErrorException(String(error));
        }
    }

    async delete(
        filter: FilterQuery<JobDocument>,
    ): Promise<PersistedJob> {
        try {
            return await this.jobModel.findOneAndDelete(filter).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Job not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }
}
