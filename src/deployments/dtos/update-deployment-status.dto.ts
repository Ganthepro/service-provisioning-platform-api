import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsEnum, IsInt, IsNotEmpty, IsString, Min } from "class-validator";
import { Environment } from "src/shared/enum/environment.enum";
import { Status } from "src/shared/enum/status.enum";

/**
 * Posted by the Jenkins job itself once it finishes. The deployment is identified the
 * same way the job names itself — `<targetEnv>/<service>-cd` plus the build number —
 * so the pipeline needs nothing beyond its own built-in env vars.
 */
export class UpdateDeploymentStatusDto {
    @IsNotEmpty()
    @IsEnum(Environment)
    @ApiProperty({
        description: "The environment the deployment targeted",
        enum: Environment,
        example: Environment.Development,
    })
    targetEnv!: Environment;

    @IsNotEmpty()
    @IsString()
    @ApiProperty({
        description: "The name of the microservice that was deployed",
        example: "billing-api",
    })
    service!: string;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    @ApiProperty({
        description: "The Jenkins build number, from the job's BUILD_NUMBER environment variable",
        example: 42,
    })
    buildNumber!: number;

    @IsNotEmpty()
    @IsEnum(Status)
    @ApiProperty({
        description: "The status the deployment reached",
        enum: Status,
        example: Status.Deployed,
    })
    status!: Status;
}
