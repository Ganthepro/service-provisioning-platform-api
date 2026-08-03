import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
    BadRequestException,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError } from 'mongoose';
import { UsersService } from './users.service';
import { User } from './users.schema';
import { Role } from 'src/shared/enum/role.enum';
import { CreateUserDto } from './dtos/create-user.dto';
import { PaginatedUserResponseDto, UserQueryDto } from './dtos';

const mockUser = {
    id: '507f1f77bcf86cd799439011',
    email: 'john.doe@example.com',
    firstname: 'John',
    lastname: 'Doe',
    role: Role.User,
};

// A chainable query mock for `find()` that PaginationFeatures consumes:
// every builder call returns itself, `countDocuments()` resolves to the
// total, and awaiting the query resolves to the documents.
const createFindQueryMock = (documents: unknown[], total: number) => {
    const query: Record<string, unknown> = {};
    query.find = jest.fn().mockReturnValue(query);
    query.skip = jest.fn().mockReturnValue(query);
    query.limit = jest.fn().mockReturnValue(query);
    query.sort = jest.fn().mockReturnValue(query);
    query.clone = jest.fn().mockReturnValue(query);
    query.countDocuments = jest.fn().mockResolvedValue(total);
    query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(documents).then(resolve, reject);
    return query;
};

const documentNotFound = () => new MongooseError.DocumentNotFoundError('filter');

describe('UsersService', () => {
    let service: UsersService;

    const modelMock = {
        create: jest.fn(),
        findOne: jest.fn(),
        find: jest.fn(),
        findOneAndUpdate: jest.fn(),
        findOneAndDelete: jest.fn(),
    };

    beforeEach(async () => {
        jest.clearAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                UsersService,
                {
                    provide: getModelToken(User.name),
                    useValue: modelMock,
                },
            ],
        }).compile();

        service = module.get<UsersService>(UsersService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('create', () => {
        const dto: CreateUserDto = {
            email: mockUser.email,
            password: 'P@ssw0rd!',
            firstname: mockUser.firstname,
            lastname: mockUser.lastname,
        };

        it('creates and returns the user', async () => {
            modelMock.create.mockResolvedValue(mockUser);

            await expect(service.create(dto)).resolves.toEqual(mockUser);
            // `role` is forced to Role.User rather than read from the DTO.
            expect(modelMock.create).toHaveBeenCalledWith({
                ...dto,
                role: Role.User,
            });
        });

        it('throws BadRequestException on a validation error', async () => {
            modelMock.create.mockRejectedValue(new MongooseError.ValidationError());

            await expect(service.create(dto)).rejects.toBeInstanceOf(BadRequestException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.create.mockRejectedValue(new Error('boom'));

            await expect(service.create(dto)).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('findOne', () => {
        it('returns the matching user', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockUser),
            });

            await expect(service.findOne({ _id: mockUser.id })).resolves.toEqual(mockUser);
            expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockUser.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.findOne({ _id: mockUser.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.findOne({ _id: mockUser.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('findPaginated', () => {
        const query: UserQueryDto = { page: 1, limit: 10, sort: '-createdAt' };

        it('returns a paginated response', async () => {
            modelMock.find.mockReturnValue(createFindQueryMock([mockUser], 1));

            const result = await service.findPaginated(query);

            expect(result).toBeInstanceOf(PaginatedUserResponseDto);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toMatchObject({ email: mockUser.email });
            expect(result.meta.total).toBe(1);
            expect(result.meta.currentPage).toBe(1);
            expect(result.meta.pageSize).toBe(10);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.find.mockImplementation(() => {
                throw new Error('boom');
            });

            await expect(service.findPaginated(query)).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('update', () => {
        const update = { firstname: 'Jane' };
        const options = { new: true };

        it('updates and returns the user', async () => {
            const updated = { ...mockUser, firstname: 'Jane' };
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(updated),
            });

            await expect(
                service.update({ _id: mockUser.id }, update, options),
            ).resolves.toEqual(updated);
            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockUser.id },
                update,
                options,
            );
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(
                service.update({ _id: mockUser.id }, update, options),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(
                service.update({ _id: mockUser.id }, update, options),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });

    describe('delete', () => {
        it('deletes the matching user', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockUser),
            });

            await expect(service.delete({ _id: mockUser.id })).resolves.toBeUndefined();
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: mockUser.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.delete({ _id: mockUser.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.delete({ _id: mockUser.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });
});
