import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { DeploymentsController } from './deployments.controller';
import { DeploymentsService } from './deployments.service';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';
import {
    CreateDeploymentDto,
    DeploymentQueryDto,
    DeploymentResponseDto,
    PaginatedDeploymentResponseDto,
    UpdateDeploymentDto,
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

describe('DeploymentsController', () => {
    let controller: DeploymentsController;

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
            controllers: [DeploymentsController],
            providers: [
                {
                    provide: DeploymentsService,
                    useValue: serviceMock,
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
                service: microservice.toString(),
                version: mockDeployment.version,
                digest: mockDeployment.digest,
            };
            serviceMock.create.mockResolvedValue(mockDeployment);

            const result = await controller.create(dto);

            expect(serviceMock.create).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(DeploymentResponseDto);
            expect(result).toMatchObject({
                _id: mockDeployment.id,
                targetEnv: Environment.Development,
                deployedBy: deployedBy.toString(),
                service: microservice.toString(),
                version: mockDeployment.version,
                digest: mockDeployment.digest,
                status: Status.Deployed,
            });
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

    describe('update', () => {
        it('updates by id with { new: true } and returns a DeploymentResponseDto', async () => {
            const dto: UpdateDeploymentDto = { status: Status.Failure };
            const updated = { ...mockDeployment, status: Status.Failure };
            serviceMock.update.mockResolvedValue(updated);

            const result = await controller.update(mockDeployment.id, dto);

            expect(serviceMock.update).toHaveBeenCalledWith(
                { _id: mockDeployment.id },
                dto,
                { new: true },
            );
            expect(result).toBeInstanceOf(DeploymentResponseDto);
            expect(result.status).toBe(Status.Failure);
        });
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
