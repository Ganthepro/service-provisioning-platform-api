import { ApiProperty } from "@nestjs/swagger";
import { Templates, TemplatesDocument } from "../templates.schema";
import { PaginatedResponse } from "src/shared/pagination/dtos";
import { repositoryNameFrom } from "src/shared/utils/repository-name.util";

export class TemplateResponseDto {
    @ApiProperty({
        description: "The unique identifier of the template",
        example: "123e4567-e89b-12d3-a456-426614174000",
        type: String
    })
    _id!: string;

    @ApiProperty({
        description: "The name of the template",
        example: "nestjs-starter",
        type: String
    })
    name!: string;

    @ApiProperty({
        description: "The repository URL of the template",
        example: "https://github.com/example/nestjs-starter",
        type: String
    })
    repositoryUrl!: string;

    constructor(template: Pick<TemplatesDocument, 'id' | keyof Templates>) {
        this._id = template.id;
        this.name = repositoryNameFrom(template.repositoryUrl);
        this.repositoryUrl = template.repositoryUrl;
    }
}

export class PaginatedTemplateResponseDto extends PaginatedResponse(
    TemplateResponseDto,
) {
    constructor(
        templates: Pick<TemplatesDocument, 'id' | keyof Templates>[],
        total: number,
        pageSize: number,
        currentPage: number,
    ) {
        const templateDtos = templates.map(
            (template) => new TemplateResponseDto(template),
        );
        super(templateDtos, total, pageSize, currentPage);
    }
}
