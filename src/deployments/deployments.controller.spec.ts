import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { DeploymentsController } from './deployments.controller';
import { DeploymentsService } from './deployments.service';
import { JenkinsService } from 'src/jenkins/jenkins.service';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import {
    CreateDeploymentDto,
    DeploymentQueryDto,
    DeploymentResponseDto,
    PaginatedDeploymentResponseDto,
    UpdateDeploymentStatusDto,
} from './dtos';

const deployedBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');

// `service` is populated by the deployments service's create path.
const microservice = {
    _id: microserviceId,
    id: microserviceId.toString(),
    name: 'billing-api',
    createdBy: deployedBy,
    template: {
        name: 'nestjs-starter',
        repositoryUrl: 'https://github.com/example/nestjs-starter',
        createdAt: new Date('2026-07-21T00:00:00.000Z'),
        updatedAt: new Date('2026-07-21T00:00:00.000Z'),
    },
    createdAt: new Date('2026-07-21T00:00:00.000Z'),
    updatedAt: new Date('2026-07-21T00:00:00.000Z'),
};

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

describe('DeploymentsController', () => {
    let controller: DeploymentsController;

    const serviceMock = {
        create: jest.fn(),
        update: jest.fn(),
        findOne: jest.fn(),
        findPaginated: jest.fn(),
        delete: jest.fn(),
    };

    const jenkinsServiceMock = {
        triggerJob: jest.fn(),
    };

    const microservicesServiceMock = {
        findOne: jest.fn(),
    };

    beforeEach(async () => {
        jest.clearAllMocks();
        serviceMock.update.mockResolvedValue(mockDeployment);

        const module: TestingModule = await Test.createTestingModule({
            controllers: [DeploymentsController],
            providers: [
                {
                    provide: DeploymentsService,
                    useValue: serviceMock,
                },
                {
                    provide: JenkinsService,
                    useValue: jenkinsServiceMock,
                },
                {
                    provide: MicroservicesService,
                    useValue: microservicesServiceMock,
                },
            ],
        }).compile();

        controller = module.get<DeploymentsController>(DeploymentsController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('create', () => {
        it('creates a deployment and returns a DeploymentResponseDto', async () => {
            const dto: CreateDeploymentDto = {
                targetEnv: Environment.Development,
                deployedBy: deployedBy.toString(),
                service: microserviceId.toString(),
                version: mockDeployment.version,
                digest: mockDeployment.digest,
            };
            serviceMock.create.mockResolvedValue(mockDeployment);
            jenkinsServiceMock.triggerJob.mockResolvedValue(42);
            serviceMock.update.mockResolvedValue({ ...mockDeployment, buildNumber: 42 });

            const result = await controller.create(dto);

            expect(serviceMock.create).toHaveBeenCalledWith(dto);
            expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('deploy-ms', {
                packageName: microservice.name,
                packageVersion: mockDeployment.version,
                packageDigest: mockDeployment.digest,
                environment: Environment.Development,
            });
            // `new: true` or the response would carry the pre-update document.
            expect(serviceMock.update).toHaveBeenCalledWith(
                { _id: mockDeployment.id },
                { buildNumber: 42 },
                { new: true },
            );
            expect(result.buildNumber).toBe(42);
            expect(result).toBeInstanceOf(DeploymentResponseDto);
            expect(result).toMatchObject({
                _id: mockDeployment.id,
                targetEnv: Environment.Development,
                deployedBy: deployedBy.toString(),
                service: microserviceId.toString(),
                version: mockDeployment.version,
                digest: mockDeployment.digest,
                status: Status.Deployed,
            });
        });

        it('deletes the deployment and rethrows when the Jenkins trigger fails', async () => {
            const error = new Error('jenkins down');
            serviceMock.create.mockResolvedValue(mockDeployment);
            jenkinsServiceMock.triggerJob.mockRejectedValueOnce(error);

            await expect(
                controller.create({} as CreateDeploymentDto),
            ).rejects.toBe(error);
            expect(serviceMock.delete).toHaveBeenCalledWith({ _id: mockDeployment.id });
        });

        it('serialises ObjectId references as strings', async () => {
            serviceMock.create.mockResolvedValue(mockDeployment);

            const result = await controller.create({} as CreateDeploymentDto);

            expect(typeof result.deployedBy).toBe('string');
            expect(typeof result.service).toBe('string');
        });
    });

    describe('findPaginated', () => {
        it('delegates to the service and returns the paginated response', async () => {
            const query: DeploymentQueryDto = { page: 1, limit: 10, sort: '-createdAt' };
            const paginated = new PaginatedDeploymentResponseDto(
                [mockDeployment],
                1,
                10,
                1,
            );
            serviceMock.findPaginated.mockResolvedValue(paginated);

            const result = await controller.findPaginated(query);

            expect(serviceMock.findPaginated).toHaveBeenCalledWith(query);
            expect(result).toBe(paginated);
        });
    });

    describe('findOne', () => {
        it('looks up by id and returns a DeploymentResponseDto', async () => {
            serviceMock.findOne.mockResolvedValue(mockDeployment);

            const result = await controller.findOne(mockDeployment.id);

            expect(serviceMock.findOne).toHaveBeenCalledWith({ _id: mockDeployment.id });
            expect(result).toBeInstanceOf(DeploymentResponseDto);
            expect(result._id).toBe(mockDeployment.id);
        });
    });

    describe('updateStatus', () => {
        const dto: UpdateDeploymentStatusDto = {
            targetEnv: Environment.Development,
            service: microservice.name,
            buildNumber: 42,
            status: Status.Deployed,
        };

        it('resolves the job name back to a microservice and updates the matching build', async () => {
            microservicesServiceMock.findOne.mockResolvedValue(microservice);
            serviceMock.update.mockResolvedValue({ ...mockDeployment, buildNumber: 42 });

            const result = await controller.updateStatus(dto);

            expect(microservicesServiceMock.findOne).toHaveBeenCalledWith({
                name: microservice.name,
            });
            expect(serviceMock.update).toHaveBeenCalledWith(
                {
                    targetEnv: Environment.Development,
                    service: microservice.id,
                    buildNumber: 42,
                },
                { status: Status.Deployed },
                { new: true },
            );
            expect(result).toBeInstanceOf(DeploymentResponseDto);
            expect(result.status).toBe(Status.Deployed);
        });

        it('propagates a failure status from the job', async () => {
            microservicesServiceMock.findOne.mockResolvedValue(microservice);
            serviceMock.update.mockResolvedValue({
                ...mockDeployment,
                status: Status.Failure,
                buildNumber: 42,
            });

            const result = await controller.updateStatus({ ...dto, status: Status.Failure });

            expect(serviceMock.update).toHaveBeenCalledWith(
                expect.anything(),
                { status: Status.Failure },
                { new: true },
            );
            expect(result.status).toBe(Status.Failure);
        });

        it('does not update anything when the microservice name is unknown', async () => {
            const error = new Error('Microservice not found');
            microservicesServiceMock.findOne.mockRejectedValueOnce(error);

            await expect(controller.updateStatus(dto)).rejects.toBe(error);
            expect(serviceMock.update).not.toHaveBeenCalled();
        });
    });

    it('exposes no update handler; a deployment is an immutable record', () => {
        expect(
            (controller as Partial<Record<'update', unknown>>).update,
        ).toBeUndefined();
    });

    describe('delete', () => {
        it('deletes by id and returns nothing', async () => {
            serviceMock.delete.mockResolvedValue(undefined);

            const result = await controller.delete(mockDeployment.id);

            expect(serviceMock.delete).toHaveBeenCalledWith({ _id: mockDeployment.id });
            expect(result).toBeUndefined();
        });
    });
});
