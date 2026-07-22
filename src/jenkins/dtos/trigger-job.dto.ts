import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";

export class TriggerJobDto {
    @IsString()
    @IsNotEmpty()
    @ApiProperty({
        description: "The name of the Jenkins job to trigger",
        example: "initial-microservice",
    })
    jobName!: string;

    @IsObject()
    @IsOptional()
    @ApiPropertyOptional({
        description: "The build parameters to pass to the Jenkins job",
        example: {
            ServiceName: "my-service",
            Template: "nestjs",
        },
    })
    parameters?: Record<string, string>;
}
