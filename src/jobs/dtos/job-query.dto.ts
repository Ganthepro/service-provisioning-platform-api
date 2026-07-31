import { PaginationQueryDto } from '../../shared/pagination/dtos';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional } from 'class-validator';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import { JobType } from '../enums/job-type.enum';

export class JobQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({
        description: 'Kind of pipeline the job ran',
        type: String,
        enum: JobType,
        example: JobType.Deploy,
    })
    @IsOptional()
    @IsEnum(JobType)
    type?: JobType;

    @ApiPropertyOptional({
        description: 'Environment the job targets',
        type: String,
        enum: Environment,
        example: Environment.Development,
    })
    @IsOptional()
    @IsEnum(Environment)
    targetEnv?: Environment;

    @ApiPropertyOptional({
        description: 'Status of the job',
        type: String,
        enum: Status,
        example: Status.Success,
    })
    @IsOptional()
    @IsEnum(Status)
    status?: Status;

    @ApiPropertyOptional({
        description: 'Name of the microservice the job acts on',
        type: String,
        example: 'billing-api',
    })
    @IsOptional()
    serviceName?: string;

    @ApiPropertyOptional({
        description: 'Id of the microservice the job acts on',
        type: String,
        example: '507f1f77bcf86cd799439014',
    })
    @IsOptional()
    @IsMongoId()
    service?: string;

    @ApiPropertyOptional({
        description: 'Id of the user who triggered the job',
        type: String,
        example: '507f1f77bcf86cd799439011',
    })
    @IsOptional()
    @IsMongoId()
    triggeredBy?: string;

    @ApiPropertyOptional({
        description: 'Version being built or deployed',
        type: String,
        example: '1.0.0',
    })
    @IsOptional()
    version?: string;

    @ApiPropertyOptional({
        description: 'Build number of the job. Not unique across job types — pair it with `type`.',
        type: Number,
        example: 42,
    })
    @IsOptional()
    buildNumber?: number;
}
