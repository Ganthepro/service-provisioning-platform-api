import { PaginationQueryDto } from '../../shared/pagination/dtos';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class MicroserviceQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({
        description: 'Name of the microservice',
        type: String,
        example: 'billing-api',
    })
    @IsOptional()
    @IsString()
    name?: string;

    @ApiPropertyOptional({
        description: 'Id of the user who created the microservice',
        type: String,
        example: '507f1f77bcf86cd799439011',
    })
    @IsOptional()
    @IsMongoId()
    createdBy?: string;

    @ApiPropertyOptional({
        description: 'Id of the template the microservice is built from',
        type: String,
        example: '507f1f77bcf86cd799439012',
    })
    @IsOptional()
    @IsMongoId()
    template?: string;
}
