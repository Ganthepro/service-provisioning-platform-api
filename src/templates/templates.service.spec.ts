import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
    BadRequestException,
    ConflictException,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError, mongo } from 'mongoose';
import { TemplatesService } from './templates.service';
import { Templates } from './templates.schema';
import { CreateTemplateDto, PaginatedTemplateResponseDto, TemplateQueryDto } from './dtos';

const mockTemplate = {
    id: '507f1f77bcf86cd799439011',
    name: 'nestjs-starter',
    repositoryUrl: 'https://github.com/example/nestjs-starter',
    createdAt: new Date('2026-07-21T00:00:00.000Z'),
    updatedAt: new Date('2026-07-21T00:00:00.000Z'),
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

// The duplicate-key error the driver raises against the unique `name` index.
const duplicateKey = () => {
    const error = new mongo.MongoServerError({ message: 'E11000 duplicate key error' });
    error.code = 11000;
    return error;
};

describe('TemplatesService', () => {
    let service: TemplatesService;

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
                TemplatesService,
                {
                    provide: getModelToken(Templates.name),
                    useValue: modelMock,
                },
            ],
        }).compile();

        service = module.get<TemplatesService>(TemplatesService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('create', () => {
        const dto: CreateTemplateDto = {
            name: mockTemplate.name,
            repositoryUrl: mockTemplate.repositoryUrl,
        };

        it('creates and returns the template', async () => {
            modelMock.create.mockResolvedValue(mockTemplate);

            await expect(service.create(dto)).resolves.toEqual(mockTemplate);
            expect(modelMock.create).toHaveBeenCalledWith(dto);
        });

        it('throws BadRequestException on a validation error', async () => {
            modelMock.create.mockRejectedValue(new MongooseError.ValidationError());

            await expect(service.create(dto)).rejects.toBeInstanceOf(BadRequestException);
        });

        it('throws ConflictException when the name is already taken', async () => {
            modelMock.create.mockRejectedValue(duplicateKey());

            await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.create.mockRejectedValue(new Error('boom'));

            await expect(service.create(dto)).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('findOne', () => {
        it('returns the matching template', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockTemplate),
            });

            await expect(service.findOne({ _id: mockTemplate.id })).resolves.toEqual(
                mockTemplate,
            );
            expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockTemplate.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.findOne({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.findOne({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('findPaginated', () => {
        const query: TemplateQueryDto = { page: 1, limit: 10, sort: '-createdAt' };

        it('returns a paginated response', async () => {
            modelMock.find.mockReturnValue(createFindQueryMock([mockTemplate], 1));

            const result = await service.findPaginated(query);

            expect(result).toBeInstanceOf(PaginatedTemplateResponseDto);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toMatchObject({
                _id: mockTemplate.id,
                name: mockTemplate.name,
                repositoryUrl: mockTemplate.repositoryUrl,
            });
            expect(result.meta.total).toBe(1);
            expect(result.meta.currentPage).toBe(1);
            expect(result.meta.pageSize).toBe(10);
        });

        it('does not filter on optional query fields that were not supplied', async () => {
            const findQuery = createFindQueryMock([mockTemplate], 1);
            modelMock.find.mockReturnValue(findQuery);

            // ValidationPipe/class-transformer yields an instance where absent
            // optional fields are present as keys holding `undefined`.
            await service.findPaginated({ ...query, query: undefined, name: undefined });

            // Those keys must be dropped rather than narrowing the filter to
            // `{ name: undefined }`, which Mongoose casts to a null match.
            // Asserted on the key set because Jest's argument equality treats
            // `{ name: undefined }` and `{}` as equal.
            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(Object.keys(filter)).toEqual([]);
        });

        it('filters by name when supplied', async () => {
            const findQuery = createFindQueryMock([mockTemplate], 1);
            modelMock.find.mockReturnValue(findQuery);

            await service.findPaginated({
                ...query,
                query: undefined,
                name: mockTemplate.name,
            });

            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(filter).toStrictEqual({ name: mockTemplate.name });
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
        const update = { name: 'nestjs-starter-v2' };
        const options = { new: true };

        it('updates and returns the template', async () => {
            const updated = { ...mockTemplate, name: 'nestjs-starter-v2' };
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(updated),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).resolves.toEqual(updated);
            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockTemplate.id },
                update,
                options,
            );
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws BadRequestException on a validation error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new MongooseError.ValidationError()),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).rejects.toBeInstanceOf(BadRequestException);
        });

        it('throws ConflictException when renaming onto an existing name', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(duplicateKey()),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).rejects.toBeInstanceOf(ConflictException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });

    describe('delete', () => {
        it('deletes the matching template', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockTemplate),
            });

            await expect(service.delete({ _id: mockTemplate.id })).resolves.toBeUndefined();
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: mockTemplate.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.delete({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.delete({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });
});
