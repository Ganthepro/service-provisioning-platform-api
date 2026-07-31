import { Injectable, Controller, Get, Post, Patch, Delete, HttpStatus, HttpCode, Body, Query, applyDecorators } from "@nestjs/common";
import { ApiParam, ApiResponse } from "@nestjs/swagger";
import {
    CreateBuildJobDto,
    CreateDeployJobDto,
    CreateDestroyJobDto,
    CreateInitializeJobDto,
    JobQueryDto,
    JobResponseDto,
    PaginatedJobResponseDto,
    UpdateJobStatusDto,
} from "./dtos";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { JobService } from "./job.service";
import { ObjectId } from "src/shared/decorators/object-id.decorator";

const ID_PARAM = {
    name: "id",
    description: "The unique identifier of the job",
    type: String,
};

/** All four trigger endpoints answer with the same set of responses. */
const TriggerResponses = () =>
    applyDecorators(
        HttpCode(HttpStatus.CREATED),
        ApiResponse({
            status: HttpStatus.CREATED,
            description: 'Job recorded and the Jenkins pipeline triggered',
            type: JobResponseDto,
        }),
        ApiResponse({
            status: HttpStatus.BAD_REQUEST,
            description: 'Invalid job payload',
            type: ErrorResponseDto,
        }),
        ApiResponse({
            status: HttpStatus.NOT_FOUND,
            description: 'Referenced microservice or template not found',
            type: ErrorResponseDto,
        }),
        ApiResponse({
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            description: 'Internal server error',
            type: ErrorResponseDto,
        }),
    );

@Injectable()
@Controller("jobs")
export class JobController {
    constructor(
        private readonly jobService: JobService,
    ) { }

    @Post('deploy')
    @TriggerResponses()
    async createDeploy(
        @Body() createDeployJobDto: CreateDeployJobDto,
    ): Promise<JobResponseDto> {
        return new JobResponseDto(await this.jobService.triggerDeploy(createDeployJobDto));
    }

    @Post('build')
    @TriggerResponses()
    async createBuild(
        @Body() createBuildJobDto: CreateBuildJobDto,
    ): Promise<JobResponseDto> {
        return new JobResponseDto(await this.jobService.triggerBuild(createBuildJobDto));
    }

    @Post('initialize')
    @TriggerResponses()
    async createInitialize(
        @Body() createInitializeJobDto: CreateInitializeJobDto,
    ): Promise<JobResponseDto> {
        return new JobResponseDto(await this.jobService.triggerInitialize(createInitializeJobDto));
    }

    @Post('destroy')
    @TriggerResponses()
    async createDestroy(
        @Body() createDestroyJobDto: CreateDestroyJobDto,
    ): Promise<JobResponseDto> {
        return new JobResponseDto(await this.jobService.triggerDestroy(createDestroyJobDto));
    }

    @Patch(":id/status")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Job status updated successfully',
        type: JobResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid status payload',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Job not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam(ID_PARAM)
    @HttpCode(HttpStatus.OK)
    async updateStatus(
        @Body() updateJobStatusDto: UpdateJobStatusDto,
        @ObjectId("id") id: string,
    ): Promise<JobResponseDto> {
        const job = await this.jobService.update(
            { _id: id },
            { status: updateJobStatusDto.status },
            { new: true },
        );
        return new JobResponseDto(job);
    }

    @Get()
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'List jobs successfully',
        type: PaginatedJobResponseDto,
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
        @Query() query: JobQueryDto,
    ): Promise<PaginatedJobResponseDto> {
        return this.jobService.findPaginated(query);
    }

    @Get(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Get job successfully',
        type: JobResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Job not found',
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
    ): Promise<JobResponseDto> {
        const job = await this.jobService.findOne({ _id: id });
        return new JobResponseDto(job);
    }

    @Delete(":id")
    @ApiResponse({
        status: HttpStatus.NO_CONTENT,
        description: 'Delete job successfully',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Job not found',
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
        await this.jobService.delete({ _id: id });
    }
}
