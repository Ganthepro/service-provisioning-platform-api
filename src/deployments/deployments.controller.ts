import { Injectable, Controller, Get, Post, Patch, Delete, HttpStatus, HttpCode, Body, Query } from "@nestjs/common";
import { ApiParam, ApiResponse } from "@nestjs/swagger";
import { CreateDeploymentDto, DeploymentQueryDto, DeploymentResponseDto, PaginatedDeploymentResponseDto, UpdateDeploymentStatusDto } from "./dtos";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { DeploymentsService } from "./deployments.service";
import { ObjectId } from "src/shared/decorators/object-id.decorator";
import { JenkinsService } from "src/jenkins/jenkins.service";
import { MicroservicesService } from "src/microservices/microservices.service";

const ID_PARAM = {
    name: "id",
    description: "The unique identifier of the deployment",
    type: String,
};

@Injectable()
@Controller("deployments")
export class DeploymentsController {
    constructor(
        private readonly deploymentsService: DeploymentsService,
        private readonly jenkinsService: JenkinsService,
        private readonly microservicesService: MicroservicesService,
    ) { }

    @Post()
    @ApiResponse({
        status: HttpStatus.CREATED,
        description: 'Create deployment successfully',
        type: DeploymentResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid deployment payload',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.CREATED)
    async create(
        @Body() createDeploymentDto: CreateDeploymentDto,
    ): Promise<DeploymentResponseDto> {
        let deployment = await this.deploymentsService.create(createDeploymentDto);
        try {
            const jobName = `${deployment.targetEnv}/${deployment.service.name}-cd`;
            const buildNumber = await this.jenkinsService.triggerJob(jobName, {
                packageVersion: deployment.version,
                packageDigest: deployment.digest,
            });
            // `new: true` so the response carries the build number we just stored,
            // not the pre-update document findOneAndUpdate returns by default.
            deployment = await this.deploymentsService.update({ _id: deployment.id }, { buildNumber }, { new: true });
        } catch (error) {
            await this.deploymentsService.delete({ _id: deployment.id });
            throw error;
        }
        return new DeploymentResponseDto(deployment);
    }

    @Patch("status")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Deployment status updated successfully',
        type: DeploymentResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid status payload',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'No deployment matches the job and build number',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.OK)
    async updateStatus(
        @Body() updateDeploymentStatusDto: UpdateDeploymentStatusDto,
    ): Promise<DeploymentResponseDto> {
        // The job knows itself as `<targetEnv>/<service>-cd`, so resolve that name back
        // to the microservice the deployment references.
        const service = await this.microservicesService.findOne({
            name: updateDeploymentStatusDto.service,
        });
        const deployment = await this.deploymentsService.update(
            {
                targetEnv: updateDeploymentStatusDto.targetEnv,
                service: service.id,
                buildNumber: updateDeploymentStatusDto.buildNumber,
            },
            { status: updateDeploymentStatusDto.status },
            { new: true },
        );
        return new DeploymentResponseDto(deployment);
    }

    @Get()
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'List deployments successfully',
        type: PaginatedDeploymentResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid query parameters',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.OK)
    async findPaginated(
        @Query() query: DeploymentQueryDto,
    ): Promise<PaginatedDeploymentResponseDto> {
        return this.deploymentsService.findPaginated(query);
    }

    @Get(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Get deployment successfully',
        type: DeploymentResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Deployment not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam(ID_PARAM)
    @HttpCode(HttpStatus.OK)
    async findOne(
        @ObjectId("id") id: string,
    ): Promise<DeploymentResponseDto> {
        const deployment = await this.deploymentsService.findOne({ _id: id });
        return new DeploymentResponseDto(deployment);
    }

    @Delete(":id")
    @ApiResponse({
        status: HttpStatus.NO_CONTENT,
        description: 'Delete deployment successfully',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Deployment not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam(ID_PARAM)
    @HttpCode(HttpStatus.NO_CONTENT)
    async delete(
        @ObjectId("id") id: string,
    ): Promise<void> {
        await this.deploymentsService.delete({ _id: id });
    }
}
