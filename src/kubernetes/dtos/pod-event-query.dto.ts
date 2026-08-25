import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Environment } from 'src/shared/enum/environment.enum';

export class PodEventQueryDto {
  @ApiProperty({
    description: 'The namespace to read events from',
    example: Environment.Development,
    enum: Environment,
  })
  @IsEnum(Environment)
  @IsNotEmpty()
  namespace!: Environment;

  @ApiPropertyOptional({
    description:
      'Limit the result to the pods of one service. Omit it to get every ' +
      'pod in the namespace.',
    example: 'service-provisioning-platform-api',
    type: String,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  serviceName?: string;
}
