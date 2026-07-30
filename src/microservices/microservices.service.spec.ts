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
const templateId = new Types.ObjectId('507f1f77bcf86cd799439012');

// Every read path populates `template`, so the fixture holds the document, not the ref.
const template = {
    _id: templateId,
    id: templateId.toString(),
    name: 'nestjs-starter',
    repositoryUrl: 'https://github.com/example/nestjs-starter',
    createdAt: new Date('2026-07-21T00:00:00.000Z'),
    updatedAt: new Date('2026-07-21T00:00:00.000Z'),
};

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
    query.populate = jest.fn().mockReturnValue(query);
    query.clone = jest.fn().mockReturnValue(query);
    query.countDocuments = jest.fn().mockResolvedValue(total);
    query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(documents).then(resolve, reject);
    return query;
};

// `findOne` chains through `.populate('template')` before `.orFail()`.
const createPopulatedQueryMock = (orFail: jest.Mock) => {
    const query: Record<string, unknown> = { orFail };
    query.populate = jest.fn().mockReturnValue(query);
    return query;
};

const documentNotFound = () => new MongooseError.DocumentNotFoundError('filter');

describe('MicroservicesService', () => {
    let service: MicroservicesService;

    const modelMock = {
        create: jest.fn(),
        findOneAndUpdate: jest.fn(),
        findOne: jest.fn(),
        find: jest.fn(),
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
            template: templateId.toString(),
        };

        it('creates, populates the template, and returns the microservice', async () => {
            const populate = jest.fn().mockResolvedValue(mockMicroservice);
            modelMock.create.mockResolvedValue({ ...mockMicroservice, populate });

            await expect(service.create(dto)).resolves.toEqual(mockMicroservice);
            expect(modelMock.create).toHaveBeenCalledWith(dto);
            expect(populate).toHaveBeenCalledWith('template');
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

    describe('update', () => {
        const update = { sourceRepoUrl: 'https://github.com/example/renamed-api' };
        // The update endpoint addresses microservices by their unique name.
        const filter = { name: mockMicroservice.name };

        it('returns the updated document by default', async () => {
            const updated = { ...mockMicroservice, ...update };
            modelMock.findOneAndUpdate.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockResolvedValue(updated)),
            );

            await expect(service.update(filter, update)).resolves.toEqual(updated);
            // `new: true`, or callers would get the pre-update document back.
            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(filter, update, {
                new: true,
            });
        });

        it('lets the caller override the query options', async () => {
            modelMock.findOneAndUpdate.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockResolvedValue(mockMicroservice)),
            );

            await service.update(filter, update, { new: false });

            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(filter, update, {
                new: false,
            });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndUpdate.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockRejectedValue(documentNotFound())),
            );

            await expect(service.update(filter, update)).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws BadRequestException on a validation error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue(
                createPopulatedQueryMock(
                    jest.fn().mockRejectedValue(new MongooseError.ValidationError()),
                ),
            );

            await expect(service.update(filter, update)).rejects.toBeInstanceOf(
                BadRequestException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockRejectedValue(new Error('boom'))),
            );

            await expect(service.update(filter, update)).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('findOne', () => {
        it('returns the matching microservice', async () => {
            modelMock.findOne.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockResolvedValue(mockMicroservice)),
            );

            await expect(service.findOne({ _id: mockMicroservice.id })).resolves.toEqual(
                mockMicroservice,
            );
            expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockMicroservice.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOne.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockRejectedValue(documentNotFound())),
            );

            await expect(
                service.findOne({ _id: mockMicroservice.id }),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOne.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockRejectedValue(new Error('boom'))),
            );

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
                template: template.name,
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

    describe('delete', () => {
        it('deletes and returns the matching microservice', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockMicroservice),
            });

            await expect(
                service.delete({ _id: mockMicroservice.id }),
            ).resolves.toEqual(mockMicroservice);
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
