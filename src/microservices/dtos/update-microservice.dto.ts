import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsUrl } from "class-validator";

/**
 * `sourceRepoUrl` is the only mutable field on a microservice — everything else is
 * fixed at provisioning time.
 */
export class UpdateMicroserviceDto {
    @IsNotEmpty()
    @IsUrl()
    @ApiProperty({
        description: "The source repository URL of the microservice",
        example: "https://github.com/example/billing-api",
    })
    sourceRepoUrl!: string;

    @IsNotEmpty()
    @IsUrl()
    @ApiProperty({
        description: "The configuration repository URL of the microservice",
        example: "https://github.com/example/billing-api-config",
    })
    configRepoUrl!: string;
}
