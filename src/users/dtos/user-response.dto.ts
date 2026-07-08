import { ApiProperty } from "@nestjs/swagger";
import { User, UserDocument } from "../users.schema";
import { PaginatedResponse } from "src/shared/pagination/dtos";

export class UserResponseDto {
    @ApiProperty({
        description: "The unique identifier of the user",
        example: "123e4567-e89b-12d3-a456-426614174000",
        type: String
    })
    _id!: string;

    @ApiProperty({
        description: "The email address of the user",
        example: "john.doe@example.com",
        type: String
    })
    email!: string;

    @ApiProperty({
        description: "The first name of the user",
        example: "John",
        type: String
    })
    firstname!: string;

    @ApiProperty({
        description: "The last name of the user",
        example: "Doe",
        type: String
    })
    lastname!: string;

    constructor(user: Pick<UserDocument, 'id' | keyof User>) {
        this._id = user.id;
        this.email = user.email;
        this.firstname = user.firstname;
        this.lastname = user.lastname;
    }
}
    
export class PaginatedUserResponseDto extends PaginatedResponse(
    UserResponseDto,
) {
    constructor(
        users: Pick<UserDocument, 'id' | keyof User>[],
        total: number,
        pageSize: number,
        currentPage: number,
    ) {
        const userDtos = users.map((user) => new UserResponseDto(user));
        super(userDtos, total, pageSize, currentPage);
    }
}