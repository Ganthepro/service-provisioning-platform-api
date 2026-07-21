import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsMongoId, IsOptional, IsUrl } from "class-validator";

// `createdBy` is set once at creation and never reassigned.
export class UpdateMicroserviceDto {
    @IsOptional()
    @IsUrl()
    @ApiPropertyOptional({
        description: "The source repository URL of the microservice",
        example: "https://github.com/example/billing-api"
    })
    sourceRepoUrl?: string;
}
