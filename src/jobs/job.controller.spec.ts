import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { JobController } from './job.controller';
import { JobService } from './job.service';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import { JobType } from './enums/job-type.enum';
import {
    CreateBuildJobDto,
    CreateDeployJobDto,
    CreateDestroyJobDto,
    CreateInitializeJobDto,
    JobQueryDto,
    JobResponseDto,
    PaginatedJobResponseDto,
    UpdateJobStatusDto,
} from './dtos';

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

describe('JobController', () => {
    let controller: JobController;

    const serviceMock = {
        triggerDeploy: jest.fn(),
        triggerBuild: jest.fn(),
        triggerInitialize: jest.fn(),
        triggerDestroy: jest.fn(),
        update: jest.fn(),
        findOne: jest.fn(),
        findPaginated: jest.fn(),
        delete: jest.fn(),
    };

    beforeEach(async () => {
        jest.clearAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [JobController],
            providers: [
                {
                    provide: JobService,
                    useValue: serviceMock,
                },
            ],
        }).compile();

        controller = module.get<JobController>(JobController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('createDeploy', () => {
        const dto: CreateDeployJobDto = {
            targetEnv: Environment.Development,
            deployedBy: triggeredBy.toString(),
            service: microserviceId.toString(),
            version: '1.4.2',
            digest: mockJob.digest,
        };

        it('delegates to triggerDeploy and returns a JobResponseDto', async () => {
            serviceMock.triggerDeploy.mockResolvedValue(mockJob);

            const result = await controller.createDeploy(dto);

            expect(serviceMock.triggerDeploy).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(JobResponseDto);
            expect(result).toMatchObject({
                _id: mockJob.id,
                type: JobType.Deploy,
                serviceName: 'billing-api',
                service: microserviceId.toString(),
                triggeredBy: triggeredBy.toString(),
                buildNumber: 42,
            });
        });

        it('builds the job url from the job type, not a hardcoded name', async () => {
            serviceMock.triggerDeploy.mockResolvedValue(mockJob);

            const result = await controller.createDeploy(dto);

            expect(result.jobUrl).toContain('/job/deploy/42');
        });

        it('propagates a trigger failure', async () => {
            const error = new Error('jenkins down');
            serviceMock.triggerDeploy.mockRejectedValueOnce(error);

            await expect(controller.createDeploy(dto)).rejects.toBe(error);
        });
    });

    describe('createBuild', () => {
        const dto: CreateBuildJobDto = {
            microserviceId: microserviceId.toString(),
            version: '1.4.2',
            branch: 'main',
        };

        it('delegates to triggerBuild and returns a JobResponseDto', async () => {
            serviceMock.triggerBuild.mockResolvedValue({
                ...mockJob,
                type: JobType.Build,
                branch: 'main',
                targetEnv: undefined,
                digest: undefined,
            });

            const result = await controller.createBuild(dto);

            expect(serviceMock.triggerBuild).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(JobResponseDto);
            expect(result.type).toBe(JobType.Build);
            expect(result.branch).toBe('main');
            expect(result.jobUrl).toContain('/job/build/42');
        });

        it('leaves deploy-only fields undefined', async () => {
            serviceMock.triggerBuild.mockResolvedValue({
                ...mockJob,
                type: JobType.Build,
                branch: 'main',
                targetEnv: undefined,
                digest: undefined,
            });

            const result = await controller.createBuild(dto);

            expect(result.targetEnv).toBeUndefined();
            expect(result.digest).toBeUndefined();
        });
    });

    describe('createInitialize', () => {
        const dto: CreateInitializeJobDto = {
            serviceName: 'billing-api',
            templateId: templateId.toString(),
        };

        it('delegates to triggerInitialize and returns a JobResponseDto', async () => {
            serviceMock.triggerInitialize.mockResolvedValue({
                ...mockJob,
                type: JobType.Initialize,
                service: undefined,
                triggeredBy: undefined,
                targetEnv: undefined,
                version: undefined,
                digest: undefined,
                template: templateId,
            });

            const result = await controller.createInitialize(dto);

            expect(serviceMock.triggerInitialize).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(JobResponseDto);
            expect(result.type).toBe(JobType.Initialize);
            expect(result.template).toBe(templateId.toString());
            expect(result.jobUrl).toContain('/job/initialize/42');
        });

        // Initialize runs before any Microservice document exists.
        it('serialises an absent service reference as undefined, not "undefined"', async () => {
            serviceMock.triggerInitialize.mockResolvedValue({
                ...mockJob,
                type: JobType.Initialize,
                service: undefined,
                triggeredBy: undefined,
            });

            const result = await controller.createInitialize(dto);

            expect(result.service).toBeUndefined();
            expect(result.triggeredBy).toBeUndefined();
            expect(result.serviceName).toBe('billing-api');
        });
    });

    describe('createDestroy', () => {
        const dto: CreateDestroyJobDto = {
            serviceName: 'billing-api',
        };

        it('delegates to triggerDestroy and returns a JobResponseDto', async () => {
            serviceMock.triggerDestroy.mockResolvedValue({
                ...mockJob,
                type: JobType.Destroy,
                service: undefined,
                targetEnv: undefined,
                version: undefined,
                digest: undefined,
            });

            const result = await controller.createDestroy(dto);

            expect(serviceMock.triggerDestroy).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(JobResponseDto);
            expect(result.type).toBe(JobType.Destroy);
            expect(result.jobUrl).toContain('/job/destroy/42');
        });
    });

    describe('findPaginated', () => {
        it('delegates to the service and returns the paginated response', async () => {
            const query: JobQueryDto = { page: 1, limit: 10, sort: '-createdAt' };
            const paginated = new PaginatedJobResponseDto([mockJob], 1, 10, 1);
            serviceMock.findPaginated.mockResolvedValue(paginated);

            const result = await controller.findPaginated(query);

            expect(serviceMock.findPaginated).toHaveBeenCalledWith(query);
            expect(result).toBe(paginated);
        });

        it('passes a type filter straight through', async () => {
            const query: JobQueryDto = {
                page: 1,
                limit: 10,
                sort: '-createdAt',
                type: JobType.Destroy,
            };
            serviceMock.findPaginated.mockResolvedValue(
                new PaginatedJobResponseDto([], 0, 10, 1),
            );

            await controller.findPaginated(query);

            expect(serviceMock.findPaginated).toHaveBeenCalledWith(query);
        });
    });

    describe('findOne', () => {
        it('looks up by id and returns a JobResponseDto', async () => {
            serviceMock.findOne.mockResolvedValue(mockJob);

            const result = await controller.findOne(mockJob.id);

            expect(serviceMock.findOne).toHaveBeenCalledWith({ _id: mockJob.id });
            expect(result).toBeInstanceOf(JobResponseDto);
            expect(result._id).toBe(mockJob.id);
        });
    });

    describe('updateStatus', () => {
        const dto: UpdateJobStatusDto = {
            status: Status.Success,
        };

        it('writes the status onto the job named in the route', async () => {
            serviceMock.update.mockResolvedValue(mockJob);

            const result = await controller.updateStatus(dto, mockJob.id);

            expect(serviceMock.update).toHaveBeenCalledWith(
                { _id: mockJob.id },
                { status: Status.Success },
                { new: true },
            );
            expect(result).toBeInstanceOf(JobResponseDto);
            expect(result.status).toBe(Status.Success);
        });

        it('propagates a failure status from the pipeline', async () => {
            serviceMock.update.mockResolvedValue({ ...mockJob, status: Status.Failure });

            const result = await controller.updateStatus(
                { status: Status.Failure },
                mockJob.id,
            );

            expect(serviceMock.update).toHaveBeenCalledWith(
                { _id: mockJob.id },
                { status: Status.Failure },
                { new: true },
            );
            expect(result.status).toBe(Status.Failure);
        });

        it('propagates a not-found error for an unknown job', async () => {
            const error = new Error('Job not found');
            serviceMock.update.mockRejectedValueOnce(error);

            await expect(controller.updateStatus(dto, mockJob.id)).rejects.toBe(error);
        });
    });

    describe('delete', () => {
        it('deletes by id and returns nothing', async () => {
            serviceMock.delete.mockResolvedValue(undefined);

            const result = await controller.delete(mockJob.id);

            expect(serviceMock.delete).toHaveBeenCalledWith({ _id: mockJob.id });
            expect(result).toBeUndefined();
        });
    });
});
