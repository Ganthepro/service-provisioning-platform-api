import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
    BadRequestException,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError, Types } from 'mongoose';
import { JobService } from './job.service';
import { Job } from './job.schema';
import { JobType } from './enums/job-type.enum';
import { JenkinsService } from 'src/jenkins/jenkins.service';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { TemplatesService } from 'src/templates/templates.service';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import { JobQueryDto, PaginatedJobResponseDto } from './dtos';

const triggeredBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const templateId = new Types.ObjectId('507f1f77bcf86cd799439012');

const mockJob = {
    id: '507f1f77bcf86cd799439013',
    type: JobType.Deploy,
    status: Status.Success,
    serviceName: 'billing-api',
    service: microserviceId,
    triggeredBy,
    targetEnv: Environment.Development,
    version: '1.4.2',
    digest: 'sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03',
    buildNumber: 42,
    createdAt: new Date('2026-07-21T00:00:00.000Z'),
    updatedAt: new Date('2026-07-21T00:00:00.000Z'),
};

const mockMicroservice = {
    id: microserviceId.toString(),
    name: 'billing-api',
};

const mockTemplate = {
    id: templateId.toString(),
    name: 'nestjs-starter',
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

// `findOne`/`findOneAndUpdate` chain through `.populate('service')` before `.orFail()`.
const createPopulatedQueryMock = (orFail: jest.Mock) => {
    const query: Record<string, unknown> = { orFail };
    query.populate = jest.fn().mockReturnValue(query);
    return query;
};

const documentNotFound = () => new MongooseError.DocumentNotFoundError('filter');

describe('JobService', () => {
    let service: JobService;

    const modelMock = {
        create: jest.fn(),
        findOne: jest.fn(),
        findOneAndUpdate: jest.fn(),
        find: jest.fn(),
        findOneAndDelete: jest.fn(),
    };

    const jenkinsServiceMock = {
        triggerJob: jest.fn(),
    };

    const microservicesServiceMock = {
        findOne: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
    };

    const templatesServiceMock = {
        findOne: jest.fn(),
    };

    beforeEach(async () => {
        jest.clearAllMocks();

        // Default happy path for the trigger flow: create -> triggerJob -> update.
        // The created document echoes the input back, because `trigger` reads
        // `type` off it to pick the Jenkins job name.
        modelMock.create.mockImplementation((job: Record<string, unknown>) => {
            const created = { ...mockJob, ...job };
            return Promise.resolve({
                ...created,
                populate: jest.fn().mockResolvedValue(created),
            });
        });
        modelMock.findOneAndUpdate.mockReturnValue(
            createPopulatedQueryMock(
                jest.fn().mockResolvedValue({ ...mockJob, buildNumber: 42 }),
            ),
        );
        modelMock.findOneAndDelete.mockReturnValue({
            orFail: jest.fn().mockResolvedValue(mockJob),
        });
        jenkinsServiceMock.triggerJob.mockResolvedValue(42);
        microservicesServiceMock.findOne.mockResolvedValue(mockMicroservice);
        microservicesServiceMock.create.mockResolvedValue(mockMicroservice);
        microservicesServiceMock.delete.mockResolvedValue(mockMicroservice);
        templatesServiceMock.findOne.mockResolvedValue(mockTemplate);

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                JobService,
                { provide: getModelToken(Job.name), useValue: modelMock },
                { provide: JenkinsService, useValue: jenkinsServiceMock },
                { provide: MicroservicesService, useValue: microservicesServiceMock },
                { provide: TemplatesService, useValue: templatesServiceMock },
            ],
        }).compile();

        service = module.get<JobService>(JobService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('triggerDeploy', () => {
        const dto = {
            targetEnv: Environment.Development,
            deployedBy: triggeredBy.toString(),
            service: microserviceId.toString(),
            version: '1.4.2',
            digest: mockJob.digest,
        };

        it('records the job, fires the deploy pipeline, and stores the build number', async () => {
            await service.triggerDeploy(dto);

            expect(microservicesServiceMock.findOne).toHaveBeenCalledWith({
                _id: microserviceId.toString(),
            });
            expect(modelMock.create).toHaveBeenCalledWith({
                type: JobType.Deploy,
                serviceName: 'billing-api',
                service: microserviceId.toString(),
                triggeredBy: triggeredBy.toString(),
                targetEnv: Environment.Development,
                version: '1.4.2',
                digest: mockJob.digest,
            });
            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockJob.id },
                { buildNumber: 42, status: Status.Running },
                { new: true },
            );
        });

        // The Jenkins job name is the JobType value verbatim, no '-ms' suffix.
        it('triggers the "deploy" job with the jobId merged in', async () => {
            await service.triggerDeploy(dto);

            expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('deploy', {
                packageName: 'billing-api',
                packageVersion: '1.4.2',
                packageDigest: mockJob.digest,
                environment: Environment.Development,
                jobId: mockJob.id,
            });
        });

        it('deletes the job record when the Jenkins trigger fails', async () => {
            const error = new Error('jenkins down');
            jenkinsServiceMock.triggerJob.mockRejectedValueOnce(error);

            await expect(service.triggerDeploy(dto)).rejects.toBe(error);
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: mockJob.id });
        });
    });

    describe('triggerBuild', () => {
        const dto = {
            microserviceId: microserviceId.toString(),
            version: '1.4.2',
            branch: 'main',
        };

        it('triggers the "build" job and records branch instead of digest', async () => {
            await service.triggerBuild(dto);

            expect(modelMock.create).toHaveBeenCalledWith({
                type: JobType.Build,
                serviceName: 'billing-api',
                service: microserviceId.toString(),
                version: '1.4.2',
                branch: 'main',
            });
            expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('build', {
                serviceName: 'billing-api',
                packageVersion: '1.4.2',
                gitBranch: 'main',
                jobId: mockJob.id,
            });
        });
    });

    describe('triggerInitialize', () => {
        const dto = {
            serviceName: 'billing-api',
            templateId: templateId.toString(),
            createdBy: triggeredBy.toString(),
        };

        // The pipeline clones by template name, so the id has to be resolved first.
        it('resolves the template id to a name before triggering', async () => {
            await service.triggerInitialize(dto);

            expect(templatesServiceMock.findOne).toHaveBeenCalledWith({
                _id: templateId.toString(),
            });
            expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('initialize', {
                serviceName: 'billing-api',
                template: 'nestjs-starter',
                jobId: mockJob.id,
            });
        });

        it('creates the microservice record it is provisioning', async () => {
            await service.triggerInitialize(dto);

            expect(microservicesServiceMock.create).toHaveBeenCalledWith({
                name: 'billing-api',
                createdBy: triggeredBy.toString(),
                template: templateId.toString(),
            });
        });

        it('records the job against the microservice it just created', async () => {
            await service.triggerInitialize(dto);

            expect(modelMock.create).toHaveBeenCalledWith({
                type: JobType.Initialize,
                serviceName: 'billing-api',
                service: microserviceId.toString(),
                triggeredBy: triggeredBy.toString(),
                template: templateId.toString(),
            });
        });

        it('removes the microservice when the Jenkins trigger fails', async () => {
            const error = new Error('jenkins down');
            jenkinsServiceMock.triggerJob.mockRejectedValueOnce(error);

            await expect(service.triggerInitialize(dto)).rejects.toBe(error);
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: mockJob.id });
            expect(microservicesServiceMock.delete).toHaveBeenCalledWith({
                _id: microserviceId.toString(),
            });
        });
    });

    describe('triggerDestroy', () => {
        const dto = { serviceName: 'billing-api' };

        it('triggers the "destroy" job from the service name alone', async () => {
            await service.triggerDestroy(dto);

            expect(modelMock.create).toHaveBeenCalledWith({
                type: JobType.Destroy,
                serviceName: 'billing-api',
            });
            expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('destroy', {
                serviceName: 'billing-api',
                jobId: mockJob.id,
            });
            expect(microservicesServiceMock.findOne).not.toHaveBeenCalled();
        });
    });

    describe('create', () => {
        it('throws BadRequestException on a validation error', async () => {
            modelMock.create.mockRejectedValue(new MongooseError.ValidationError());

            await expect(
                service.create({ type: JobType.Destroy, serviceName: 'x' }),
            ).rejects.toBeInstanceOf(BadRequestException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.create.mockRejectedValue(new Error('boom'));

            await expect(
                service.create({ type: JobType.Destroy, serviceName: 'x' }),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });

    describe('findOne', () => {
        it('returns the matching job', async () => {
            modelMock.findOne.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockResolvedValue(mockJob)),
            );

            await expect(service.findOne({ _id: mockJob.id })).resolves.toEqual(mockJob);
            expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockJob.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOne.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockRejectedValue(documentNotFound())),
            );

            await expect(service.findOne({ _id: mockJob.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOne.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockRejectedValue(new Error('boom'))),
            );

            await expect(service.findOne({ _id: mockJob.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('update', () => {
        it('defaults to returning the updated document', async () => {
            await service.update({ _id: mockJob.id }, { status: Status.Success });

            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockJob.id },
                { status: Status.Success },
                { new: true },
            );
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndUpdate.mockReturnValue(
                createPopulatedQueryMock(jest.fn().mockRejectedValue(documentNotFound())),
            );

            await expect(
                service.update({ _id: mockJob.id }, { status: Status.Failure }),
            ).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('updateStatus', () => {
        /** Makes the next `update` resolve to a job of the given type and status. */
        const resolveUpdatedJob = (type: JobType, status: Status) =>
            modelMock.findOneAndUpdate.mockReturnValue(
                createPopulatedQueryMock(
                    jest.fn().mockResolvedValue({ ...mockJob, type, status }),
                ),
            );

        it('writes the status through', async () => {
            resolveUpdatedJob(JobType.Deploy, Status.Success);

            await service.updateStatus(mockJob.id, Status.Success);

            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockJob.id },
                { status: Status.Success },
                { new: true },
            );
        });

        // A failed initialize means the microservice never came into existence.
        it('removes the microservice when an initialize job fails', async () => {
            resolveUpdatedJob(JobType.Initialize, Status.Failure);

            await service.updateStatus(mockJob.id, Status.Failure);

            expect(microservicesServiceMock.delete).toHaveBeenCalledWith({
                name: 'billing-api',
            });
        });

        it('keeps the microservice when an initialize job succeeds', async () => {
            resolveUpdatedJob(JobType.Initialize, Status.Success);

            await service.updateStatus(mockJob.id, Status.Success);

            expect(microservicesServiceMock.delete).not.toHaveBeenCalled();
        });

        it('leaves the microservice alone when a non-initialize job fails', async () => {
            resolveUpdatedJob(JobType.Deploy, Status.Failure);

            await service.updateStatus(mockJob.id, Status.Failure);

            expect(microservicesServiceMock.delete).not.toHaveBeenCalled();
        });

        // The pipeline only needs to know its status was recorded.
        it('still reports the status when the microservice cleanup fails', async () => {
            resolveUpdatedJob(JobType.Initialize, Status.Failure);
            microservicesServiceMock.delete.mockRejectedValueOnce(
                new NotFoundException('Microservice not found'),
            );

            await expect(
                service.updateStatus(mockJob.id, Status.Failure),
            ).resolves.toMatchObject({ status: Status.Failure });
        });
    });

    describe('findPaginated', () => {
        const query: JobQueryDto = { page: 1, limit: 10, sort: '-createdAt' };

        it('returns a paginated response', async () => {
            modelMock.find.mockReturnValue(createFindQueryMock([mockJob], 1));

            const result = await service.findPaginated(query);

            expect(result).toBeInstanceOf(PaginatedJobResponseDto);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toMatchObject({
                _id: mockJob.id,
                type: JobType.Deploy,
                status: Status.Success,
                version: mockJob.version,
            });
            expect(result.meta.total).toBe(1);
        });

        it('does not filter on optional query fields that were not supplied', async () => {
            const findQuery = createFindQueryMock([mockJob], 1);
            modelMock.find.mockReturnValue(findQuery);

            await service.findPaginated({
                ...query,
                query: undefined,
                type: undefined,
                targetEnv: undefined,
                status: undefined,
                service: undefined,
                triggeredBy: undefined,
            });

            // Asserted on the key set because Jest's argument equality treats
            // `{ status: undefined }` and `{}` as equal.
            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(Object.keys(filter)).toEqual([]);
        });

        it('filters by job type and status when supplied', async () => {
            const findQuery = createFindQueryMock([mockJob], 1);
            modelMock.find.mockReturnValue(findQuery);

            await service.findPaginated({
                ...query,
                query: undefined,
                type: JobType.Destroy,
                status: Status.Failure,
            });

            const filter = (findQuery.find as jest.Mock).mock.calls[0][0];
            expect(filter).toStrictEqual({
                type: JobType.Destroy,
                status: Status.Failure,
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
        it('deletes and returns the matching job', async () => {
            await expect(service.delete({ _id: mockJob.id })).resolves.toEqual(mockJob);
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: mockJob.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.delete({ _id: mockJob.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.delete({ _id: mockJob.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });
});
