import { ApiPropertyOptional, OmitType, PartialType } from "@nestjs/swagger";
import { IsMongoId, IsOptional } from "class-validator";
import { CreateMicroserviceDto } from "./create-microservice.dto";

// `createdBy` is set once at creation and never reassigned.
export class UpdateMicroserviceDto extends PartialType(
    OmitType(CreateMicroserviceDto, ['createdBy'] as const),
) {
    @IsOptional()
    @IsMongoId()
    @ApiPropertyOptional({
        description: "The id of the most recent deployment of this microservice",
        example: "507f1f77bcf86cd799439013"
    })
    lastDeploy?: string;
}
