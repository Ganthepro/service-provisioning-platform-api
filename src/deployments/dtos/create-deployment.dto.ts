import { ApiProperty } from "@nestjs/swagger";
import { IsEnum, IsMongoId, IsNotEmpty, IsString } from "class-validator";
import { Environment } from "src/shared/enum/environment.enum";

export class CreateDeploymentDto {
    @IsNotEmpty()
    @IsEnum(Environment)
    @ApiProperty({
        description: "The environment the deployment targets",
        enum: Environment,
        example: Environment.Development
    })
    targetEnv!: Environment;

    // TODO: Consider removing this field and using the authenticated user instead.
    @IsNotEmpty()
    @IsMongoId()
    @ApiProperty({
        description: "The id of the user triggering the deployment",
        example: "507f1f77bcf86cd799439011"
    })
    deployedBy!: string;

    @IsNotEmpty()
    @IsMongoId()
    @ApiProperty({
        description: "The id of the microservice being deployed",
        example: "507f1f77bcf86cd799439014"
    })
    service!: string;

    @IsNotEmpty()
    @IsString()
    @ApiProperty({
        description: "The version being deployed",
        example: "1.4.2"
    })
    version!: string;

    @IsNotEmpty()
    @IsString()
    @ApiProperty({
        description: "The image digest being deployed",
        example: "sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03"
    })
    digest!: string;
}
