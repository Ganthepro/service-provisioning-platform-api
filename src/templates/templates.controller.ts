import { Injectable, Controller, Get, Post, Patch, Delete, HttpStatus, HttpCode, Body, Query } from "@nestjs/common";
import { ApiParam, ApiResponse } from "@nestjs/swagger";
import { CreateTemplateDto, PaginatedTemplateResponseDto, TemplateQueryDto, TemplateResponseDto, UpdateTemplateDto } from "./dtos";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { TemplatesService } from "./templates.service";
import { ObjectId } from "src/shared/decorators/object-id.decorator";

@Injectable()
@Controller("templates")
export class TemplatesController {
    constructor(
        private readonly templatesService: TemplatesService,
    ) { }

    @Post()
    @ApiResponse({
        status: HttpStatus.CREATED,
        description: 'Create template successfully',
        type: TemplateResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid template payload',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.CONFLICT,
        description: 'Template already exists',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.CREATED)
    async create(
        @Body() createTemplateDto: CreateTemplateDto,
    ): Promise<TemplateResponseDto> {
        const template = await this.templatesService.create(createTemplateDto);
        return new TemplateResponseDto(template);
    }

    @Get()
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'List templates successfully',
        type: PaginatedTemplateResponseDto,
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
        @Query() query: TemplateQueryDto,
    ): Promise<PaginatedTemplateResponseDto> {
        return this.templatesService.findPaginated(query);
    }

    @Get(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Get template successfully',
        type: TemplateResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Template not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam({
        name: "id",
        description: "The unique identifier of the template",
        type: String,
    })
    @HttpCode(HttpStatus.OK)
    async findOne(
        @ObjectId("id") id: string,
    ): Promise<TemplateResponseDto> {
        const template = await this.templatesService.findOne({ _id: id });
        return new TemplateResponseDto(template);
    }

    @Patch(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Update template successfully',
        type: TemplateResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Template not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam({
        name: "id",
        description: "The unique identifier of the template",
        type: String,
    })
    @HttpCode(HttpStatus.OK)
    async update(
        @ObjectId("id") id: string,
        @Body() updateTemplateDto: UpdateTemplateDto,
    ): Promise<TemplateResponseDto> {
        const template = await this.templatesService.update(
            { _id: id },
            updateTemplateDto,
            { new: true },
        );
        return new TemplateResponseDto(template);
    }

    @Delete(":id")
    @ApiResponse({
        status: HttpStatus.NO_CONTENT,
        description: 'Delete template successfully',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'Template not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam({
        name: "id",
        description: "The unique identifier of the template",
        type: String,
    })
    @HttpCode(HttpStatus.NO_CONTENT)
    async delete(
        @ObjectId("id") id: string,
    ): Promise<void> {
        await this.templatesService.delete({ _id: id });
    }
}
