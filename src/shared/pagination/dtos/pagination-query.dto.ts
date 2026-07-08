import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class PaginationQueryDto {
    @ApiProperty({
        required: false,
        default: '',
        description: 'Search query',
        type: String,
        example: 'John',
    })
    @IsOptional()
    @IsString()
    @Transform(({ value }) => value.toLowerCase())
    query?: string;

    @ApiProperty({
        required: false,
        default: 1,
        description: 'Page number',
        type: Number,
        example: 1,
    })
    @IsOptional()
    @Transform(({ value }) => parseInt(value))
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiProperty({
        required: false,
        default: 10,
        description: 'Items per page',
        type: Number,
        example: 10,
    })
    @IsOptional()
    @Transform(({ value }) => parseInt(value))
    @IsInt()
    @Min(1)
    limit: number = 10;

    @ApiProperty({
        required: false,
        default: '-createdAt',
        description: 'Sort',
        type: String,
        example: '-createdAt',
    })
    @IsOptional()
    @IsString()
    sort: string = '-createdAt';
}