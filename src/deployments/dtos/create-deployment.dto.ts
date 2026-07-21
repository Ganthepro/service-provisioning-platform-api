import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { Environment } from "src/shared/enum/environment.enum";
import { Status } from "src/shared/enum/status.enum";

export class CreateDeploymentDto {
    @IsNotEmpty()
    @IsEnum(Environment)
    @ApiProperty({
        description: "The environment the deployment targets",
        enum: Environment,
        example: Environment.Development
    })
    targetEnv!: Environment;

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

    @IsOptional()
    @IsEnum(Status)
    @ApiPropertyOptional({
        description: "The status of the deployment; defaults to initializing",
        enum: Status,
        example: Status.Initializing
    })
    status?: Status;
}
