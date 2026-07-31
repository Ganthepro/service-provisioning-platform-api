import { ApiProperty } from "@nestjs/swagger";
import { IsMongoId, IsNotEmpty, IsString } from "class-validator";

export class CreateBuildJobDto {
    @IsMongoId()
    @IsNotEmpty()
    @ApiProperty({
        description: "The id of the microservice being built",
        example: "507f1f77bcf86cd799439011"
    })
    microserviceId!: string;

    @IsNotEmpty()
    @IsString()
    @ApiProperty({
        description: "The version being built",
        example: "1.4.2"
    })
    version!: string;

    @IsString()
    @IsNotEmpty()
    @ApiProperty({
        description: "Git branch to build",
        example: "main"
    })
    branch!: string;
}