import { ApiProperty } from "@nestjs/swagger";
import { IsEnum, IsNotEmpty } from "class-validator";
import { Status } from "src/shared/enum/status.enum";

/**
 * Posted by the Jenkins pipeline itself, which identifies the job by the `:id` route
 * param — the `jobId` build parameter it was triggered with.
 */
export class UpdateJobStatusDto {
    @IsNotEmpty()
    @IsEnum(Status)
    @ApiProperty({
        description: "The status the job reached",
        enum: Status,
        example: Status.Success,
    })
    status!: Status;
}
