import { IsMongoId, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateDestroyJobDto {
  @IsNotEmpty()
  @IsMongoId()
  @ApiProperty({
    description: 'The ID of the microservice being destroyed',
    example: '507f1f77bcf86cd799439011',
  })
  microserviceId!: string;
}
