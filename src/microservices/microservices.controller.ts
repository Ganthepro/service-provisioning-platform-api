import { Injectable, Controller, Get, Post, Patch, Delete, HttpStatus, HttpCode, Body, Param, Query } from "@nestjs/common";
import { ApiParam, ApiResponse } from "@nestjs/swagger";
import { CreateMicroserviceDto, MicroserviceQueryDto, MicroserviceResponseDto, PaginatedMicroserviceResponseDto, UpdateMicroserviceDto } from "./dtos";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { MicroservicesService } from "./microservices.service";
import { ObjectId } from "src/shared/decorators/object-id.decorator";
import { JenkinsService } from "src/jenkins/jenkins.service";

const ID_PARAM = {
    name: "id",
    description: "The unique identifier of the microservice",
    type: String,
};

const NAME_PARAM = {
    name: "name",
    description: "The unique name of the microservice",
    type: String,
};

@Injectable()
@Controller("microservices")
export class MicroservicesController {
    constructor(
        private readonly microservicesService: MicroservicesService,
        private readonly jenkinsService: JenkinsService,
    ) { }

    @Post()
    @ApiResponse({
        status: HttpStatus.CREATED,
        description: 'Create microservice successfully',
        type: MicroserviceResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid microservice payload',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.CREATED)
    async create(
        @Body() createMicroserviceDto: CreateMicroserviceDto,
    ): Promise<MicroserviceResponseDto> {
        const microservice = await this.microservicesService.create(
            createMicroserviceDto,
        );
        try {
            await this.jenkinsService.triggerJob('initial-ms', {
                serviceName: microservice.name,
                template: microservice.template.name,
            });
        } catch (error) {
            await this.microservicesService.delete({ _id: microservice.id });
            throw error;
        }
        return new MicroserviceResponseDto(microservice);
    }

    @Get()
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'List microservices successfully',
        type: PaginatedMicroserviceResponseDto,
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
        @Query() query: MicroserviceQueryDto,
    ): Promise<PaginatedMicroserviceResponseDto> {
        return this.microservicesService.findPaginated(query);
    }

    @Get(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Get microservice successfully',
        type: MicroserviceResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Microservice not found',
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
    ): Promise<MicroserviceResponseDto> {
        const microservice = await this.microservicesService.findOne({ _id: id });
        return new MicroserviceResponseDto(microservice);
    }

    @Patch(":name")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Update microservice successfully',
        type: MicroserviceResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid microservice payload',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Microservice not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam(NAME_PARAM)
    @HttpCode(HttpStatus.OK)
    async update(
        @Param("name") name: string,
        @Body() updateMicroserviceDto: UpdateMicroserviceDto,
    ): Promise<MicroserviceResponseDto> {
        // `name` is unique on the schema, so it identifies a single microservice.
        const microservice = await this.microservicesService.update(
            { name },
            updateMicroserviceDto,
        );
        return new MicroserviceResponseDto(microservice);
    }

    @Delete(":id")
    @ApiResponse({
        status: HttpStatus.NO_CONTENT,
        description: 'Delete microservice successfully',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Microservice not found',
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
        const microservice = await this.microservicesService.delete({ _id: id });
        await this.jenkinsService.triggerJob('destroy-ms', {
            serviceName: microservice.name,
        });
    }
}
