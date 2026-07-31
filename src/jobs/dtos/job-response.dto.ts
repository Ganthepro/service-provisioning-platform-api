import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Types } from "mongoose";
import { Job, JobDocument } from "../job.schema";
import { MicroserviceDocument } from "src/microservices/microservices.schema";
import { PaginatedResponse } from "src/shared/pagination/dtos";
import { Environment } from "src/shared/enum/environment.enum";
import { Status } from "src/shared/enum/status.enum";
import { JobType } from "../enums/job-type.enum";
import { ConfigService } from "@nestjs/config";
import { GLOBAL_CONFIG } from "src/shared/constants/global-config.constant";

const configService = new ConfigService();

export class JobResponseDto {
    @ApiProperty({
        description: "The unique identifier of the job",
        example: "507f1f77bcf86cd799439013",
        type: String
    })
    _id!: string;

    @ApiProperty({
        description: "The kind of pipeline this job ran",
        enum: JobType,
        example: JobType.Deploy
    })
    type!: JobType;

    @ApiProperty({
        description: "The status of the job",
        enum: Status,
        example: Status.Success
    })
    status!: Status;

    @ApiProperty({
        description: "The name of the microservice the job acts on",
        example: "billing-api",
        type: String
    })
    serviceName!: string;

    @ApiPropertyOptional({
        description: "The id of the microservice the job acts on, when one exists",
        example: "507f1f77bcf86cd799439014",
        type: String
    })
    service?: string;

    @ApiPropertyOptional({
        description: "The id of the user who triggered the job",
        example: "507f1f77bcf86cd799439011",
        type: String
    })
    triggeredBy?: string;

    @ApiPropertyOptional({
        description: "The environment the job targets (deploy jobs)",
        enum: Environment,
        example: Environment.Development
    })
    targetEnv?: Environment;

    @ApiPropertyOptional({
        description: "The version being built or deployed",
        example: "1.4.2",
        type: String
    })
    version?: string;

    @ApiPropertyOptional({
        description: "The image digest being deployed (deploy jobs)",
        example: "sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03",
        type: String
    })
    digest?: string;

    @ApiPropertyOptional({
        description: "The git branch being built (build jobs)",
        example: "main",
        type: String
    })
    branch?: string;

    @ApiPropertyOptional({
        description: "The id of the template used (initialize jobs)",
        example: "507f1f77bcf86cd799439012",
        type: String
    })
    template?: string;

    @ApiPropertyOptional({
        description: "The build number of the job",
        example: 42,
        type: Number,
    })
    buildNumber?: number;

    @ApiProperty({
        description: "The timestamp when the job was created",
        example: Date.now().toString(),
        type: String
    })
    createdAt!: Date;

    @ApiProperty({
        description: "Job URL",
        example: "https://jenkins.example.com/job/deploy/42",
        type: String
    })
    jobUrl!: string;

    constructor(job: Pick<JobDocument, 'id' | keyof Job>) {
        this._id = job.id;
        this.type = job.type;
        this.status = job.status;
        this.serviceName = job.serviceName;
        // `service` is populated on most read paths and absent entirely on
        // initialize/destroy jobs, so handle all three shapes.
        this.service = job.service
            ? job.service instanceof Types.ObjectId
                ? job.service.toString()
                : String((job.service as unknown as MicroserviceDocument)._id)
            : undefined;
        this.triggeredBy = job.triggeredBy ? String(job.triggeredBy) : undefined;
        this.targetEnv = job.targetEnv;
        this.version = job.version;
        this.digest = job.digest;
        this.branch = job.branch;
        this.template = job.template ? String(job.template) : undefined;
        this.buildNumber = job.buildNumber;
        this.createdAt = job.createdAt;
        // The Jenkins job name is the JobType value verbatim.
        this.jobUrl = `${configService.get(GLOBAL_CONFIG.JENKINS_URL)}/job/${job.type}/${job.buildNumber}`;
    }
}

export class PaginatedJobResponseDto extends PaginatedResponse(
    JobResponseDto,
) {
    constructor(
        jobs: Pick<JobDocument, 'id' | keyof Job>[],
        total: number,
        pageSize: number,
        currentPage: number,
    ) {
        const jobDtos = jobs.map(
            (job) => new JobResponseDto(job),
        );
        super(jobDtos, total, pageSize, currentPage);
    }
}
