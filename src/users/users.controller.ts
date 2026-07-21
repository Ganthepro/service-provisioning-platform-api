import { Injectable, Controller, Get, Post, Patch, Delete, HttpStatus, HttpCode, Body, Query } from "@nestjs/common";
import { ApiParam, ApiResponse } from "@nestjs/swagger";
import { PaginatedUserResponseDto, UserQueryDto } from "./dtos";
import { UserResponseDto } from "./dtos/user-response.dto";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { CreateUserDto } from "./dtos/create-user.dto";
import { UpdateUserDto } from "./dtos/update-user.dto";
import { UsersService } from "./users.service";
import { ObjectId } from "src/shared/decorators/object-id.decorator";

@Injectable()
@Controller("users")
export class UsersController {
    constructor(
        private readonly userService: UsersService,
    ) { }

    @Post()
    @ApiResponse({
        status: HttpStatus.CREATED,
        description: 'Create user successfully',
        type: UserResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.CONFLICT,
        description: 'User already exists',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.CREATED)
    async create(
        // @Req() request: Pick<AuthenticatedRequest, 'user'>,
        @Body() createUserDto: CreateUserDto,
    ): Promise<UserResponseDto> {
        const user = await this.userService.create(createUserDto);
        return new UserResponseDto(user);
    }

    @Get()
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'List users successfully',
        type: PaginatedUserResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid query parameters',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.OK)
    async findPaginated(
        @Query() query: UserQueryDto,
    ): Promise<PaginatedUserResponseDto> {
        return this.userService.findPaginated(query);
    }

    @Get(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Get user successfully',
        type: UserResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'User not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam({
        name: "id",
        description: "The unique identifier of the user",
        type: String,
    })
    @HttpCode(HttpStatus.OK)
    async findOne(
        @ObjectId("id") id: string,
    ): Promise<UserResponseDto> {
        const user = await this.userService.findOne({ _id: id });
        return new UserResponseDto(user);
    }

    @Patch(":id")
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Update user successfully',
        type: UserResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'User not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam({
        name: "id",
        description: "The unique identifier of the user",
        type: String,
    })
    @HttpCode(HttpStatus.OK)
    async update(
        @ObjectId("id") id: string,
        @Body() updateUserDto: UpdateUserDto,
    ): Promise<UserResponseDto> {
        const user = await this.userService.update(
            { _id: id },
            updateUserDto,
            { new: true },
        );
        return new UserResponseDto(user);
    }

    @Delete(":id")
    @ApiResponse({
        status: HttpStatus.NO_CONTENT,
        description: 'Delete user successfully',
    })
    @ApiResponse({
        status: HttpStatus.NOT_FOUND,
        description: 'User not found',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Internal server error',
        type: ErrorResponseDto,
    })
    @ApiParam({
        name: "id",
        description: "The unique identifier of the user",
        type: String,
    })
    @HttpCode(HttpStatus.NO_CONTENT)
    async delete(
        @ObjectId("id") id: string,
    ): Promise<void> {
        await this.userService.delete({ _id: id });
    }
}
