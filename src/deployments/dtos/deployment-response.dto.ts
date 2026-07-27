import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Types } from "mongoose";
import { Deployment, DeploymentDocument } from "../deployments.schema";
import { MicroserviceDocument } from "src/microservices/microservices.schema";
import { PaginatedResponse } from "src/shared/pagination/dtos";
import { Environment } from "src/shared/enum/environment.enum";
import { Status } from "src/shared/enum/status.enum";
import { ConfigService } from "@nestjs/config";
import { GLOBAL_CONFIG } from "src/shared/constants/global-config.constant";

const configService = new ConfigService();

export class DeploymentResponseDto {
    @ApiProperty({
        description: "The unique identifier of the deployment",
        example: "507f1f77bcf86cd799439013",
        type: String
    })
    _id!: string;

    @ApiProperty({
        description: "The environment the deployment targets",
        enum: Environment,
        example: Environment.Development
    })
    targetEnv!: Environment;

    @ApiProperty({
        description: "The id of the user who triggered the deployment",
        example: "507f1f77bcf86cd799439011",
        type: String
    })
    deployedBy!: string;

    @ApiProperty({
        description: "The id of the microservice being deployed",
        example: "507f1f77bcf86cd799439014",
        type: String
    })
    service!: string;

    @ApiProperty({
        description: "The version being deployed",
        example: "1.4.2",
        type: String
    })
    version!: string;

    @ApiProperty({
        description: "The image digest being deployed",
        example: "sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03",
        type: String
    })
    digest!: string;

    @ApiProperty({
        description: "The status of the deployment",
        enum: Status,
        example: Status.Deployed
    })
    status!: Status;

    @ApiPropertyOptional({
        description: "The build number of the deployment",
        example: 42,
        type: Number,
    })
    buildNumber?: number;

    @ApiProperty({
        description: "The timestamp when the deployment was created",
        example: Date.now().toString(),
        type: String
    })
    createdAt!: Date;

    @ApiProperty({
        description: "Job URL of the deployment",
        example: "https://jenkins.example.com/job/dev/job/my-service-cd/42/",
        type: String
    })
    jobUrl!: string;

    constructor(deployment: Pick<DeploymentDocument, 'id' | keyof Deployment>) {
        this._id = deployment.id;
        this.targetEnv = deployment.targetEnv;
        this.deployedBy = String(deployment.deployedBy);
        this.service = deployment.service instanceof Types.ObjectId
            ? deployment.service.toString()
            : String((deployment.service as unknown as MicroserviceDocument)._id);
        this.version = deployment.version;
        this.digest = deployment.digest;
        this.status = deployment.status;
        this.buildNumber = deployment.buildNumber;
        this.createdAt = deployment.createdAt;
        this.jobUrl = `${configService.get(GLOBAL_CONFIG.JENKINS_URL)}/job/${deployment.targetEnv}/job/${(deployment.service as unknown as MicroserviceDocument).name}-cd/${deployment.buildNumber}`;
    }
}

export class PaginatedDeploymentResponseDto extends PaginatedResponse(
    DeploymentResponseDto,
) {
    constructor(
        deployments: Pick<DeploymentDocument, 'id' | keyof Deployment>[],
        total: number,
        pageSize: number,
        currentPage: number,
    ) {
        const deploymentDtos = deployments.map(
            (deployment) => new DeploymentResponseDto(deployment),
        );
        super(deploymentDtos, total, pageSize, currentPage);
    }
}
