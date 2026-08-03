import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsUrl, ValidateIf } from 'class-validator';
import { UpdateJobStatusDto } from 'src/jobs/shared/dtos';
import { Status } from 'src/shared/enum/status.enum';

export class UpdateInitializeJobStatusDto extends UpdateJobStatusDto {
  @ApiPropertyOptional({
    description:
      'The URL of the source repository, required when status is success',
    type: String,
    example: 'https://github.com/example/billing-api',
  })
  @ValidateIf(
    (object: UpdateInitializeJobStatusDto) => object.status === Status.Success,
  )
  @IsNotEmpty()
  @IsUrl()
  sourceRepoUrl?: string;

  @ApiPropertyOptional({
    description:
      'The URL of the app config repository, required when status is success',
    type: String,
    example: 'https://github.com/example/billing-api-config',
  })
  @ValidateIf(
    (object: UpdateInitializeJobStatusDto) => object.status === Status.Success,
  )
  @IsNotEmpty()
  @IsUrl()
  configRepoUrl?: string;
}
