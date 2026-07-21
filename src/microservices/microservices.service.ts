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
            return await this.microserviceModel.create(createMicroserviceDto);
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findOne(
        filter: FilterQuery<MicroserviceDocument>,
    ): Promise<Pick<MicroserviceDocument, 'id' | keyof Microservice>> {
        try {
            return await this.microserviceModel.findOne(filter).orFail();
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
                .sorting();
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

    async update(
        filter: FilterQuery<MicroserviceDocument>,
        update: UpdateQuery<MicroserviceDocument>,
        options: QueryOptions<MicroserviceDocument>,
    ): Promise<Pick<MicroserviceDocument, 'id' | keyof Microservice>> {
        try {
            return await this.microserviceModel.findOneAndUpdate(
                filter,
                update,
                options,
            ).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Microservice not found');
            }
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async delete(
        filter: FilterQuery<MicroserviceDocument>,
    ): Promise<void> {
        try {
            await this.microserviceModel.findOneAndDelete(filter).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Microservice not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }
}
