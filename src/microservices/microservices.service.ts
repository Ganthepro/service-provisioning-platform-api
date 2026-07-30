import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { Microservice, MicroserviceDocument } from "./microservices.schema";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Error, FilterQuery, UpdateQuery, QueryOptions } from "mongoose";
import { CreateMicroserviceDto, MicroserviceQueryDto, PaginatedMicroserviceResponseDto } from "./dtos";
import { PaginationFeatures } from "src/shared/pagination/pagination-features";

@Injectable()
export class MicroservicesService {
    constructor(
        @InjectModel(Microservice.name)
        private readonly microserviceModel: Model<MicroserviceDocument>,
    ) { }

    async create(
        createMicroserviceDto: CreateMicroserviceDto,
    ): Promise<Pick<MicroserviceDocument, 'id' | keyof Microservice>> {
        try {
            const microservice = await this.microserviceModel.create(createMicroserviceDto);
            // `create` does not apply ref population, so populate explicitly to
            // match the `template: Templates` type on the schema class.
            return await microservice.populate('template');
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async update(
        filter: FilterQuery<MicroserviceDocument>,
        update: UpdateQuery<MicroserviceDocument>,
        options: QueryOptions<MicroserviceDocument> = { new: true },
    ): Promise<Pick<MicroserviceDocument, 'id' | keyof Microservice>> {
        try {
            return await this.microserviceModel
                .findOneAndUpdate(filter, update, options)
                .populate('template')
                .orFail();
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Microservice not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findOne(
        filter: FilterQuery<MicroserviceDocument>,
    ): Promise<Pick<MicroserviceDocument, 'id' | keyof Microservice>> {
        try {
            // Populate so callers can read `template.name`; the raw ref is just an ObjectId.
            return await this.microserviceModel.findOne(filter).populate('template').orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Microservice not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findPaginated(
        query: MicroserviceQueryDto,
    ): Promise<PaginatedMicroserviceResponseDto> {
        try {
            const features = new PaginationFeatures<MicroserviceDocument>(
                this.microserviceModel.find(),
                query,
            )
                .filter()
                .pagination()
                .sorting()
                .populate({ path: 'template' });
            const microservices = await features.mongooseQuery;
            const total = await features.total;
            return new PaginatedMicroserviceResponseDto(
                microservices,
                total,
                query.limit,
                query.page,
            );
        } catch (error) {
            throw new InternalServerErrorException(String(error));
        }
    }

    async delete(
        filter: FilterQuery<MicroserviceDocument>,
    ): Promise<Pick<MicroserviceDocument, 'id' | keyof Microservice>> {
        try {
            return await this.microserviceModel.findOneAndDelete(filter).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Microservice not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }
}
