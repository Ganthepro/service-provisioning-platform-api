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
    @IsEnum(Status)
    @ApiProperty({
        description: "The status the deployment reached",
        enum: Status,
        example: Status.Deployed,
    })
    status!: Status;
}
