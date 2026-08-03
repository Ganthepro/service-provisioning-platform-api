import { ApiProperty } from "@nestjs/swagger";
import { IsMongoId, IsNotEmpty, IsString } from "class-validator";

export class CreateInitializeJobDto {
    @IsString()
    @IsNotEmpty()
    @ApiProperty({
        description: "The name of the microservice being initialized",
        example: "user-service"
    })
    serviceName!: string;

    @IsMongoId()
    @IsNotEmpty()
    @ApiProperty({
        description: "The id of the template being used to initialize the microservice",
        example: "507f1f77bcf86cd799439011"
    })
    templateId!: string;

    // TODO: Consider removing this field and using the authenticated user instead.
    @IsMongoId()
    @IsNotEmpty()
    @ApiProperty({
        description: "The id of the user creating the microservice",
        example: "507f1f77bcf86cd799439011"
    })
    createdBy!: string;
}