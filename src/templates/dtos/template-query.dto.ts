import { PaginationQueryDto } from '../../shared/pagination/dtos';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class TemplateQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({
        description: 'Name of the template',
        type: String,
        example: 'nestjs-starter',
    })
    @IsOptional()
    @IsString()
    name?: string;
}
