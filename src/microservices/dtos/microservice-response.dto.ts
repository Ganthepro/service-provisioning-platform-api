import { InternalServerErrorException } from "@nestjs/common";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Types } from "mongoose";
import { Microservice, MicroserviceDocument } from "../microservices.schema";
import { PaginatedResponse } from "src/shared/pagination/dtos";
import { repositoryNameFrom } from "src/shared/utils/repository-name.util";

export class MicroserviceResponseDto {
    @ApiProperty({
        description: "The unique identifier of the microservice",
        example: "507f1f77bcf86cd799439011",
        type: String
    })
    _id!: string;

    @ApiProperty({
        description: "The name of the microservice",
        example: "billing-api",
        type: String
    })
    name!: string;

    @ApiProperty({
        description: "The id of the user who created the microservice",
        example: "507f1f77bcf86cd799439011",
        type: String
    })
    createdBy!: string;

    @ApiPropertyOptional({
        description: "The id of the most recent deployment, if the service has deployed",
        example: "507f1f77bcf86cd799439013",
        type: String
    })
    lastDeploy?: string;

    @ApiProperty({
        description: "The name of the template the microservice is built from",
        example: "nestjs",
        type: String
    })
    template!: string;

    @ApiPropertyOptional({
        description: "The source repository URL of the microservice",
        example: "https://github.com/example/billing-api",
        type: String
    })
    sourceRepoUrl?: string;

    @ApiPropertyOptional({
        description: "The configuration repository URL of the microservice",
        example: "https://github.com/example/billing-api-config",
        type: String
    })
    configRepoUrl?: string;

    constructor(microservice: Pick<MicroserviceDocument, 'id' | keyof Microservice>) {
        this._id = microservice.id;
        this.name = microservice.name;
        this.createdBy = String(microservice.createdBy);
        this.lastDeploy = microservice.lastDeploy
            ? String(microservice.lastDeploy)
            : undefined;
        if (microservice.template instanceof Types.ObjectId)
            throw new InternalServerErrorException('Microservice template was not populated');
        this.template = repositoryNameFrom(microservice.template.repositoryUrl);
        this.sourceRepoUrl = microservice.sourceRepoUrl ? microservice.sourceRepoUrl : undefined;
        this.configRepoUrl = microservice.configRepoUrl ? microservice.configRepoUrl : undefined;
    }
}

export class PaginatedMicroserviceResponseDto extends PaginatedResponse(
    MicroserviceResponseDto,
) {
    constructor(
        microservices: Pick<MicroserviceDocument, 'id' | keyof Microservice>[],
        total: number,
        pageSize: number,
        currentPage: number,
    ) {
        const microserviceDtos = microservices.map(
            (microservice) => new MicroserviceResponseDto(microservice),
        );
        super(microserviceDtos, total, pageSize, currentPage);
    }
}
