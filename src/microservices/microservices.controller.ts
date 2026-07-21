import { Injectable, Controller, Get, Post, Patch, Delete, HttpStatus, HttpCode, Body, Query } from "@nestjs/common";
import { ApiParam, ApiResponse } from "@nestjs/swagger";
import { CreateMicroserviceDto, MicroserviceQueryDto, MicroserviceResponseDto, PaginatedMicroserviceResponseDto, UpdateMicroserviceDto } from "./dtos";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { MicroservicesService } from "./microservices.service";
import { ObjectId } from "src/shared/decorators/object-id.decorator";

const ID_PARAM = {
    name: "id",
    description: "The unique identifier of the microservice",
    type: String,
};

@Injectable()
@Controller("microservices")
export class MicroservicesController {
    constructor(
        private readonly microservicesService: MicroservicesService,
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

    @Patch(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Update microservice successfully',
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
    async update(
        @ObjectId("id") id: string,
        @Body() updateMicroserviceDto: UpdateMicroserviceDto,
    ): Promise<MicroserviceResponseDto> {
        const microservice = await this.microservicesService.update(
            { _id: id },
            updateMicroserviceDto,
            { new: true },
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
        await this.microservicesService.delete({ _id: id });
    }
}
