import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { User, UserDocument } from "./users.schema";
import { CreateUserDto } from "./dtos/create-user.dto";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Error, FilterQuery, UpdateQuery, QueryOptions } from "mongoose";
import { PaginatedUserResponseDto, UserQueryDto } from "./dtos";
import { PaginationFeatures } from "src/shared/pagination/pagination-features";
import { Role } from "src/shared/enum/role.enum";

@Injectable()
export class UsersService {
    constructor(
        @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    ) { }

    async create(
        createUserDto: CreateUserDto,
    ): Promise<Pick<UserDocument, 'id' | keyof User>> {
        try {
            // `role` is assigned here rather than taken from the DTO so a
            // client cannot escalate its own privileges at sign-up.
            return await this.userModel.create({
                ...createUserDto,
                role: Role.User,
            });
        } catch (error) {
            if (error instanceof Error.ValidationError) {
                throw new BadRequestException(error.message);
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findOne(
        filter: FilterQuery<UserDocument>,
    ): Promise<Pick<UserDocument, 'id' | keyof User>> {
        try {
            return await this.userModel.findOne(filter).orFail()
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('User not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async findPaginated(query: UserQueryDto): Promise<PaginatedUserResponseDto> {
        try {
            const features = new PaginationFeatures<UserDocument>(
                this.userModel.find(),
                query,
            )
                .filter()
                .pagination()
                .sorting();
            const users = await features.mongooseQuery;
            const total = await features.total;
            return new PaginatedUserResponseDto(users, total, query.limit, query.page);
        } catch (error) {
            throw new InternalServerErrorException(String(error));
        }
    }

    async update(
        filter: FilterQuery<UserDocument>,
        update: UpdateQuery<UserDocument>,
        options: QueryOptions<UserDocument>,
    ): Promise<Pick<UserDocument, 'id' | keyof User>> {
        try {
            return await this.userModel.findOneAndUpdate(
                filter,
                update,
                options,
            ).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('User not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }

    async delete(
        filter: FilterQuery<UserDocument>,
    ): Promise<void> {
        try {
            await this.userModel.findOneAndDelete(filter).orFail();
        } catch (error) {
            if (error instanceof Error.DocumentNotFoundError) {
                throw new NotFoundException('User not found');
            }
            throw new InternalServerErrorException(String(error));
        }
    }
}