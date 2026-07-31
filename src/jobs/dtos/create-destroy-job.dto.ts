import { IsNotEmpty, IsString } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateDestroyJobDto {
    @IsNotEmpty()
    @IsString()
    @ApiProperty({
        description: "The name of the microservice being destroyed",
        example: "user-service"
    })
    serviceName!: string;
}