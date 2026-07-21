import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
    BadRequestException,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError, Types } from 'mongoose';
import { MicroservicesService } from './microservices.service';
import { Microservice } from './microservices.schema';
import {
    CreateMicroserviceDto,
    MicroserviceQueryDto,
    PaginatedMicroserviceResponseDto,
} from './dtos';

const createdBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const template = new Types.ObjectId('507f1f77bcf86cd799439012');

const mockMicroservice = {
    id: '507f1f77bcf86cd799439014',
    name: 'billing-api',
    createdBy,
    template,
    sourceRepoUrl: 'https://github.com/example/billing-api',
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

describe('MicroservicesService', () => {
    let service: MicroservicesService;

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
                MicroservicesService,
                {
                    provide: getModelToken(Microservice.name),
                    useValue: modelMock,
                },
            ],
        }).compile();

        service = module.get<MicroservicesService>(MicroservicesService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('create', () => {
        const dto: CreateMicroserviceDto = {
            name: mockMicroservice.name,
            createdBy: createdBy.toString(),
            template: template.toString(),
            sourceRepoUrl: mockMicroservice.sourceRepoUrl,
        };

        it('creates and returns the microservice', async () => {
            modelMock.create.mockResolvedValue(mockMicroservice);

            await expect(service.create(dto)).resolves.toEqual(mockMicroservice);
            expect(modelMock.create).toHaveBeenCalledWith(dto);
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
        it('returns the matching microservice', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockMicroservice),
            });

            await expect(service.findOne({ _id: mockMicroservice.id })).resolves.toEqual(
                mockMicroservice,
            );
            expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockMicroservice.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(
                service.findOne({ _id: mockMicroservice.id }),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(
                service.findOne({ _id: mockMicroservice.id }),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });

    describe('findPaginated', () => {
        const query: MicroserviceQueryDto = { page: 1, limit: 10, sort: '-createdAt' };

        it('returns a paginated response', async () => {
            modelMock.find.mockReturnValue(createFindQueryMock([mockMicroservice], 1));

            const result = await service.findPaginated(query);

            expect(result).toBeInstanceOf(PaginatedMicroserviceResponseDto);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toMatchObject({
                _id: mockMicroservice.id,
                name: mockMicroservice.name,
                createdBy: createdBy.toString(),
                template: template.toString(),
            });
            expect(result.meta.total).toBe(1);
            expect(result.meta.currentPage).toBe(1);
            expect(result.meta.pageSize).toBe(10);
        });

        it('does not filter on optional query fields that were not supplied', async () => {
            const findQuery = createFindQueryMock([mockMicroservice], 1);
            modelMock.find.mockReturnValue(findQuery);

            await service.findPaginated({
                ...query,
                query: undefined,
                name: undefined,
                createdBy: undefined,
                template: undefined,
            });

            // Asserted on the key set because Jest's argument equality treats
            // `{ name: undefined }` and `{}` as equal.
            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(Object.keys(filter)).toEqual([]);
        });

        it('filters by the supplied fields', async () => {
            const findQuery = createFindQueryMock([mockMicroservice], 1);
            modelMock.find.mockReturnValue(findQuery);

            await service.findPaginated({
                ...query,
                query: undefined,
                name: mockMicroservice.name,
                createdBy: createdBy.toString(),
            });

            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(filter).toStrictEqual({
                name: mockMicroservice.name,
                createdBy: createdBy.toString(),
            });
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
        const update = { name: 'billing-api-v2' };
        const options = { new: true };

        it('updates and returns the microservice', async () => {
            const updated = { ...mockMicroservice, name: 'billing-api-v2' };
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(updated),
            });

            await expect(
                service.update({ _id: mockMicroservice.id }, update, options),
            ).resolves.toEqual(updated);
            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockMicroservice.id },
                update,
                options,
            );
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(
                service.update({ _id: mockMicroservice.id }, update, options),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws BadRequestException on a validation error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new MongooseError.ValidationError()),
            });

            await expect(
                service.update({ _id: mockMicroservice.id }, update, options),
            ).rejects.toBeInstanceOf(BadRequestException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(
                service.update({ _id: mockMicroservice.id }, update, options),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });

    describe('delete', () => {
        it('deletes the matching microservice', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockMicroservice),
            });

            await expect(
                service.delete({ _id: mockMicroservice.id }),
            ).resolves.toBeUndefined();
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({
                _id: mockMicroservice.id,
            });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(
                service.delete({ _id: mockMicroservice.id }),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(
                service.delete({ _id: mockMicroservice.id }),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });
});
