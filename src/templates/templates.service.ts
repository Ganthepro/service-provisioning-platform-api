import { BadRequestException, ConflictException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { Templates, TemplatesDocument } from "./templates.schema";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Error, mongo, FilterQuery, UpdateQuery, QueryOptions } from "mongoose";
import { CreateTemplateDto, PaginatedTemplateResponseDto, TemplateQueryDto } from "./dtos";
import { PaginationFeatures } from "src/shared/pagination/pagination-features";

@Injectable()
export class TemplatesService {
    constructor(
        @InjectModel(Templates.name) private readonly templateModel: Model<TemplatesDocument>,
    ) { }

    async create(
        createTemplateDto: CreateTemplateDto,
    ): Promise<Pick<TemplatesDocument, 'id' | keyof Templates>> {
        try {
            return await this.templateModel.create({ ...createTemplateDto });
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            } else if (error instanceof mongo.MongoServerError && error.code === 11000) {
                throw new ConflictException('Template with this name already exists');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findOne(
        filter: FilterQuery<TemplatesDocument>,
    ): Promise<Pick<TemplatesDocument, 'id' | keyof Templates>> {
        try {
            return await this.templateModel.findOne(filter).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Template not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findPaginated(query: TemplateQueryDto): Promise<PaginatedTemplateResponseDto> {
        try {
            const features = new PaginationFeatures<TemplatesDocument>(
                this.templateModel.find(),
                query,
            )
                .filter()
                .pagination()
                .sorting();
            const templates = await features.mongooseQuery;
            const total = await features.total;
            return new PaginatedTemplateResponseDto(templates, total, query.limit, query.page);
        } catch (error) {
            throw new InternalServerErrorException(String(error));
        }
    }

    async update(
        filter: FilterQuery<TemplatesDocument>,
        update: UpdateQuery<TemplatesDocument>,
        options: QueryOptions<TemplatesDocument>,
    ): Promise<Pick<TemplatesDocument, 'id' | keyof Templates>> {
        try {
            return await this.templateModel.findOneAndUpdate(
                filter,
                update,
                options,
            ).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Template not found');
            }
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            if (error instanceof mongo.MongoServerError && error.code === 11000) {
                throw new ConflictException('Template with this name already exists');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async delete(
        filter: FilterQuery<TemplatesDocument>,
    ): Promise<void> {
        try {
            await this.templateModel.findOneAndDelete(filter).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Template not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }
}
