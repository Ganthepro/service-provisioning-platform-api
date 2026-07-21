import { ApiProperty } from "@nestjs/swagger";
import { IsMongoId, IsNotEmpty, IsString, IsUrl } from "class-validator";

export class CreateMicroserviceDto {
    @IsNotEmpty()
    @IsString()
    @ApiProperty({
        description: "The name of the microservice",
        example: "billing-api"
    })
    name!: string;

    @IsNotEmpty()
    @IsMongoId()
    @ApiProperty({
        description: "The id of the user creating the microservice",
        example: "507f1f77bcf86cd799439011"
    })
    createdBy!: string;

    @IsNotEmpty()
    @IsMongoId()
    @ApiProperty({
        description: "The id of the template the microservice is built from",
        example: "507f1f77bcf86cd799439012"
    })
    template!: string;

    @IsNotEmpty()
    @IsUrl()
    @ApiProperty({
        description: "The source repository URL of the microservice",
        example: "https://github.com/example/billing-api"
    })
    sourceRepoUrl!: string;
}
