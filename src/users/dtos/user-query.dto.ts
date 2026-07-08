import { PaginationQueryDto } from '../../shared/pagination/dtos';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from 'src/shared/enum/role.enum';
import { IsEnum, IsOptional } from 'class-validator';

export class UserQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({
        description: 'Role of the user',
        type: String,
        enum: Role,
        example: Role.User,
    })
    @IsOptional()
    @IsEnum(Role)
    role?: Role;
}