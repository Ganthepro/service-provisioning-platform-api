import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Environment } from 'src/shared/enum/environment.enum';

export class PodQueryDto {
  @ApiProperty({
    description: 'The namespace to query',
    example: Environment.Development,
    enum: Environment,
  })
  @IsEnum(Environment)
  @IsNotEmpty()
  namespace!: Environment;

  @ApiPropertyOptional({
    description: 'The name of the service to filter pods by',
    type: String,
    example: 'service-provisioning-platform',
  })
  @IsOptional()
  @IsString()
  serviceName?: string;

  @ApiPropertyOptional({
    description: 'Maximum pods to return in one page',
    type: Number,
    default: 10,
    example: 10,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(String(value), 10))
  @IsInt()
  @Min(1)
  @Max(500)
  limit: number = 10;

  @ApiPropertyOptional({
    description:
      'Cursor from the previous response (`meta.continue`). Omit it for the ' +
      'first page. It is an opaque token, not a page number — a page number is ' +
      'rejected with 400.',
    type: String,
    example: 'eyJ2IjoibWV0YS5rOHMuaW8vdjEiLCJydiI6MTIzNH0',
  })
  @IsOptional()
  @IsString()
  continue?: string;
}
