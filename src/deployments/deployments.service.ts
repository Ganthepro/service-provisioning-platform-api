import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { Deployment, DeploymentDocument } from "./deployments.schema";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Error, FilterQuery } from "mongoose";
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
            // `create` does not apply ref population, so populate explicitly to
            // match the `service: Microservice` type on the schema class.
            return await deployment.populate('service');
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findOne(
        filter: FilterQuery<DeploymentDocument>,
    ): Promise<Pick<DeploymentDocument, 'id' | keyof Deployment>> {
        try {
            return await this.deploymentModel.findOne(filter).orFail();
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
                .sorting();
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
