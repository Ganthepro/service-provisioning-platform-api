import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
    BadRequestException,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError, Types } from 'mongoose';
import { DeploymentsService } from './deployments.service';
import { Deployment } from './deployments.schema';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import {
    CreateDeploymentDto,
    DeploymentQueryDto,
    PaginatedDeploymentResponseDto,
} from './dtos';

const deployedBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const microservice = new Types.ObjectId('507f1f77bcf86cd799439014');

const mockDeployment = {
    id: '507f1f77bcf86cd799439013',
    targetEnv: Environment.Development,
    deployedBy,
    service: microservice,
    version: '1.4.2',
    digest: 'sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03',
    status: Status.Deployed,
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

describe('DeploymentsService', () => {
    let service: DeploymentsService;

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
                DeploymentsService,
                {
                    provide: getModelToken(Deployment.name),
                    useValue: modelMock,
                },
            ],
        }).compile();

        service = module.get<DeploymentsService>(DeploymentsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('create', () => {
        const dto: CreateDeploymentDto = {
            targetEnv: Environment.Development,
            deployedBy: deployedBy.toString(),
            service: microservice.toString(),
            version: mockDeployment.version,
            digest: mockDeployment.digest,
        };

        it('creates and returns the deployment', async () => {
            modelMock.create.mockResolvedValue(mockDeployment);

            await expect(service.create(dto)).resolves.toEqual(mockDeployment);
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
        it('returns the matching deployment', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockDeployment),
            });

            await expect(service.findOne({ _id: mockDeployment.id })).resolves.toEqual(
                mockDeployment,
            );
            expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockDeployment.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.findOne({ _id: mockDeployment.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.findOne({ _id: mockDeployment.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('findPaginated', () => {
        const query: DeploymentQueryDto = { page: 1, limit: 10, sort: '-createdAt' };

        it('returns a paginated response', async () => {
            modelMock.find.mockReturnValue(createFindQueryMock([mockDeployment], 1));

            const result = await service.findPaginated(query);

            expect(result).toBeInstanceOf(PaginatedDeploymentResponseDto);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toMatchObject({
                _id: mockDeployment.id,
                targetEnv: Environment.Development,
                status: Status.Deployed,
                version: mockDeployment.version,
            });
            expect(result.meta.total).toBe(1);
            expect(result.meta.currentPage).toBe(1);
            expect(result.meta.pageSize).toBe(10);
        });

        it('does not filter on optional query fields that were not supplied', async () => {
            const findQuery = createFindQueryMock([mockDeployment], 1);
            modelMock.find.mockReturnValue(findQuery);

            await service.findPaginated({
                ...query,
                query: undefined,
                targetEnv: undefined,
                status: undefined,
                service: undefined,
                deployedBy: undefined,
            });

            // Asserted on the key set because Jest's argument equality treats
            // `{ status: undefined }` and `{}` as equal.
            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(Object.keys(filter)).toEqual([]);
        });

        it('filters by status and target environment when supplied', async () => {
            const findQuery = createFindQueryMock([mockDeployment], 1);
            modelMock.find.mockReturnValue(findQuery);

            await service.findPaginated({
                ...query,
                query: undefined,
                status: Status.Failure,
                targetEnv: Environment.Production,
            });

            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(filter).toStrictEqual({
                status: Status.Failure,
                targetEnv: Environment.Production,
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
        const update = { status: Status.Failure };
        const options = { new: true };

        it('updates and returns the deployment', async () => {
            const updated = { ...mockDeployment, status: Status.Failure };
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(updated),
            });

            await expect(
                service.update({ _id: mockDeployment.id }, update, options),
            ).resolves.toEqual(updated);
            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockDeployment.id },
                update,
                options,
            );
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(
                service.update({ _id: mockDeployment.id }, update, options),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws BadRequestException on a validation error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new MongooseError.ValidationError()),
            });

            await expect(
                service.update({ _id: mockDeployment.id }, update, options),
            ).rejects.toBeInstanceOf(BadRequestException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(
                service.update({ _id: mockDeployment.id }, update, options),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });

    describe('delete', () => {
        it('deletes the matching deployment', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockDeployment),
            });

            await expect(service.delete({ _id: mockDeployment.id })).resolves.toBeUndefined();
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({
                _id: mockDeployment.id,
            });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.delete({ _id: mockDeployment.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.delete({ _id: mockDeployment.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });
});
