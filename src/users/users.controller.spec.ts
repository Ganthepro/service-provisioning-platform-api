import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UserResponseDto } from './dtos/user-response.dto';
import { PaginatedUserResponseDto, UserQueryDto } from './dtos';
import { CreateUserDto } from './dtos/create-user.dto';
import { UpdateUserDto } from './dtos/update-user.dto';
import { Role } from 'src/shared/enum/role.enum';

const mockUser = {
    id: '507f1f77bcf86cd799439011',
    email: 'john.doe@example.com',
    firstname: 'John',
    lastname: 'Doe',
    role: Role.User,
    createdAt: new Date(),
};

describe('UsersController', () => {
    let controller: UsersController;

    const serviceMock = {
        create: jest.fn(),
        findOne: jest.fn(),
        findPaginated: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
    };

    beforeEach(async () => {
        jest.clearAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [UsersController],
            providers: [
                {
                    provide: UsersService,
                    useValue: serviceMock,
                },
            ],
        }).compile();

        controller = module.get<UsersController>(UsersController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('create', () => {
        it('creates a user and returns a UserResponseDto', async () => {
            const dto: CreateUserDto = {
                email: mockUser.email,
                password: 'P@ssw0rd!',
                firstname: mockUser.firstname,
                lastname: mockUser.lastname,
            };
            serviceMock.create.mockResolvedValue(mockUser);

            const result = await controller.create(dto);

            expect(serviceMock.create).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(UserResponseDto);
            expect(result).toMatchObject({
                _id: mockUser.id,
                email: mockUser.email,
                firstname: mockUser.firstname,
                lastname: mockUser.lastname,
            });
        });
    });

    describe('findPaginated', () => {
        it('delegates to the service and returns the paginated response', async () => {
            const query: UserQueryDto = { page: 1, limit: 10, sort: '-createdAt' };
            const paginated = new PaginatedUserResponseDto([mockUser], 1, 10, 1);
            serviceMock.findPaginated.mockResolvedValue(paginated);

            const result = await controller.findPaginated(query);

            expect(serviceMock.findPaginated).toHaveBeenCalledWith(query);
            expect(result).toBe(paginated);
        });
    });

    describe('findOne', () => {
        it('looks up by id and returns a UserResponseDto', async () => {
            serviceMock.findOne.mockResolvedValue(mockUser);

            const result = await controller.findOne(mockUser.id);

            expect(serviceMock.findOne).toHaveBeenCalledWith({ _id: mockUser.id });
            expect(result).toBeInstanceOf(UserResponseDto);
            expect(result._id).toBe(mockUser.id);
        });
    });

    describe('update', () => {
        it('updates by id with { new: true } and returns a UserResponseDto', async () => {
            const dto: UpdateUserDto = { firstname: 'Jane' };
            const updated = { ...mockUser, firstname: 'Jane' };
            serviceMock.update.mockResolvedValue(updated);

            const result = await controller.update(mockUser.id, dto);

            expect(serviceMock.update).toHaveBeenCalledWith(
                { _id: mockUser.id },
                dto,
                { new: true },
            );
            expect(result).toBeInstanceOf(UserResponseDto);
            expect(result.firstname).toBe('Jane');
        });
    });

    describe('delete', () => {
        it('deletes by id and returns nothing', async () => {
            serviceMock.delete.mockResolvedValue(mockUser);

            const result = await controller.delete(mockUser.id);

            expect(serviceMock.delete).toHaveBeenCalledWith({ _id: mockUser.id });
            expect(result).toBeUndefined();
        });
    });
});
