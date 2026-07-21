import { Injectable, Controller, Get, Post, Patch, Delete, HttpStatus, HttpCode, Body, Query } from "@nestjs/common";
import { ApiParam, ApiResponse } from "@nestjs/swagger";
import { CreateDeploymentDto, DeploymentQueryDto, DeploymentResponseDto, PaginatedDeploymentResponseDto, UpdateDeploymentDto } from "./dtos";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { DeploymentsService } from "./deployments.service";
import { ObjectId } from "src/shared/decorators/object-id.decorator";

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
        const deployment = await this.deploymentsService.create(createDeploymentDto);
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

    @Patch(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Update deployment successfully',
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
    async update(
        @ObjectId("id") id: string,
        @Body() updateDeploymentDto: UpdateDeploymentDto,
    ): Promise<DeploymentResponseDto> {
        const deployment = await this.deploymentsService.update(
            { _id: id },
            updateDeploymentDto,
            { new: true },
        );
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
