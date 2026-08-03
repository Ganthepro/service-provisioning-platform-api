import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsUrl } from "class-validator";
import { UpdateJobStatusDto } from "src/jobs/shared/dtos";

export class UpdateInitializeJobStatusDto extends UpdateJobStatusDto {
    @ApiPropertyOptional({
        description: 'The URL of the source repository',
        type: String,
        example: 'https://github.com/example/billing-api'
    })
    @IsOptional()
    @IsUrl()
    sourceRepoUrl?: string;

    @ApiPropertyOptional({
        description: 'The URL of the app config repository',
        type: String,
        example: 'https://github.com/example/billing-api-config'
    })
    @IsOptional()
    @IsUrl()
    configRepoUrl?: string;
}