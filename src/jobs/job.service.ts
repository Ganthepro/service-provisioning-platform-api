import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { Deployment, DeploymentDocument } from "./deployments.schema";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Error, FilterQuery, UpdateQuery, QueryOptions } from "mongoose";
import { CreateDeploymentDto, DeploymentQueryDto, PaginatedDeploymentResponseDto } from "./dtos";
import { PaginationFeatures } from "src/shared/pagination/pagination-features";

@Injectable()
export class DeploymentsService {
    constructor(
        @InjectModel(Deployment.name)
        private readonly deploymentModel: Model<DeploymentDocument>,
    ) { }

    async create(
        createDeploymentDto: CreateDeploymentDto,
    ): Promise<Pick<DeploymentDocument, 'id' | keyof Deployment>> {
        try {
            const deployment = await this.deploymentModel.create(createDeploymentDto);
            return await deployment.populate('service');
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async update(
        filter: FilterQuery<DeploymentDocument>,
        update: UpdateQuery<DeploymentDocument>,
        options: QueryOptions<DeploymentDocument> = { new: true },
    ): Promise<Pick<DeploymentDocument, 'id' | keyof Deployment>> {
        try {
            // Populate so callers can read `service.name`; the raw ref is just an ObjectId.
            const updatedDeployment = await this.deploymentModel.findOneAndUpdate(
                filter,
                update,
                options,
            ).populate('service').orFail();
            return updatedDeployment;
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Deployment not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findOne(
        filter: FilterQuery<DeploymentDocument>,
    ): Promise<Pick<DeploymentDocument, 'id' | keyof Deployment>> {
        try {
            return await this.deploymentModel.findOne(filter).populate('service').orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Deployment not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findPaginated(
        query: DeploymentQueryDto,
    ): Promise<PaginatedDeploymentResponseDto> {
        try {
            const features = new PaginationFeatures<DeploymentDocument>(
                this.deploymentModel.find(),
                query,
            )
                .filter()
                .pagination()
                .sorting()
                .populate({ path: 'service' });
            const deployments = await features.mongooseQuery;
            const total = await features.total;
            return new PaginatedDeploymentResponseDto(
                deployments,
                total,
                query.limit,
                query.page,
            );
        } catch (error) {
            throw new InternalServerErrorException(String(error));
        }
    }

    async delete(
        filter: FilterQuery<DeploymentDocument>,
    ): Promise<Pick<DeploymentDocument, 'id' | keyof Deployment>> {
        try {
            return await this.deploymentModel.findOneAndDelete(filter).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('Deployment not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }
}
