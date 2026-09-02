import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsUrl } from "class-validator";

export class CreateTemplateDto {
    @IsNotEmpty()
    @IsUrl()
    @ApiProperty({
        description: "The repository URL of the template",
        example: "https://github.com/example/nestjs-starter"
    })
    repositoryUrl!: string;
}
