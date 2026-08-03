import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsString, IsStrongPassword } from "class-validator";



export class CreateUserDto {
    @IsEmail()
    @IsNotEmpty()
    @ApiProperty({
        description: "The email of the user",
        example: "john.doe@example.com"
    })
    email!: string;

    @IsNotEmpty()
    @ApiProperty({
        description: "The password of the user",
        example: "P@ssw0rd!"
    })
    @IsStrongPassword({
        minLength: 8,
        minLowercase: 1,
        minUppercase: 1,
        minNumbers: 1,
        minSymbols: 1,
    })
    password!: string;

    @IsNotEmpty()
    @ApiProperty({
        description: "The first name of the user",
        example: "John"
    })
    @IsString()
    firstname!: string;

    @IsNotEmpty()
    @ApiProperty({
        description: "The last name of the user",
        example: "Doe"
    })
    @IsString()
    lastname!: string;
}