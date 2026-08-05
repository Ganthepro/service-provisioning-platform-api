import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsPositive,
  ValidateIf,
} from 'class-validator';
import { Status } from 'src/shared/enum/status.enum';

export class UpdateJobStatusDto {
  @IsNotEmpty()
  @IsEnum(Status)
  @ApiProperty({
    description: 'The status the job reached',
    enum: Status,
    example: Status.Success,
  })
  status!: Status;

  @ValidateIf((object: UpdateJobStatusDto) => object.status === Status.Success)
  @IsNotEmpty()
  @IsPositive()
  @IsInt()
  @ApiPropertyOptional({
    description: 'The build number of the job, required when status is success',
    example: 42,
  })
  buildNumber?: number;
}
