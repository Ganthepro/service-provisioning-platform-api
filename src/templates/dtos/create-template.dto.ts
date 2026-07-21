import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, IsUrl } from "class-validator";

export class CreateTemplateDto {
    @IsNotEmpty()
    @IsString()
    @ApiProperty({
        description: "The name of the template",
        example: "nestjs-starter"
    })
    name!: string;

    @IsNotEmpty()
    @IsUrl()
    @ApiProperty({
        description: "The repository URL of the template",
        example: "https://github.com/example/nestjs-starter"
    })
    repositoryUrl!: string;
}
