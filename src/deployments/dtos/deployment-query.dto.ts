import { PaginationQueryDto } from '../../shared/pagination/dtos';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional } from 'class-validator';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';

export class DeploymentQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({
        description: 'Environment the deployment targets',
        type: String,
        enum: Environment,
        example: Environment.Development,
    })
    @IsOptional()
    @IsEnum(Environment)
    targetEnv?: Environment;

    @ApiPropertyOptional({
        description: 'Status of the deployment',
        type: String,
        enum: Status,
        example: Status.Deployed,
    })
    @IsOptional()
    @IsEnum(Status)
    status?: Status;

    @ApiPropertyOptional({
        description: 'Id of the microservice being deployed',
        type: String,
        example: '507f1f77bcf86cd799439014',
    })
    @IsOptional()
    @IsMongoId()
    service?: string;

    @ApiPropertyOptional({
        description: 'Id of the user who triggered the deployment',
        type: String,
        example: '507f1f77bcf86cd799439011',
    })
    @IsOptional()
    @IsMongoId()
    deployedBy?: string;

    @ApiPropertyOptional({
        description: 'Version of the microservice being deployed',
        type: String,
        example: '1.0.0',
    })
    @IsOptional()
    version?: string;

    @ApiPropertyOptional({
        description: 'Build number of the deployment',
        type: Number,
        example: 42,
    })
    @IsOptional()
    buildNumber?: number;
}
