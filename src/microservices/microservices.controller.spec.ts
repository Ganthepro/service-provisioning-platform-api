import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { MicroservicesController } from './microservices.controller';
import { MicroservicesService } from './microservices.service';
import { JenkinsService } from 'src/jenkins/jenkins.service';
import {
    CreateMicroserviceDto,
    MicroserviceQueryDto,
    MicroserviceResponseDto,
    PaginatedMicroserviceResponseDto,
    UpdateMicroserviceDto,
} from './dtos';

const createdBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const templateId = new Types.ObjectId('507f1f77bcf86cd799439012');
const lastDeploy = new Types.ObjectId('507f1f77bcf86cd799439013');

// `template` is populated by the service's create/find paths.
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

describe('MicroservicesController', () => {
    let controller: MicroservicesController;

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

    beforeEach(async () => {
        jest.clearAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [MicroservicesController],
            providers: [
                {
                    provide: MicroservicesService,
                    useValue: serviceMock,
                },
                {
                    provide: JenkinsService,
                    useValue: jenkinsServiceMock,
                },
            ],
        }).compile();

        controller = module.get<MicroservicesController>(MicroservicesController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('create', () => {
        it('creates a microservice and returns a MicroserviceResponseDto', async () => {
            const dto: CreateMicroserviceDto = {
                name: mockMicroservice.name,
                createdBy: createdBy.toString(),
                template: templateId.toString(),
            };
            serviceMock.create.mockResolvedValue(mockMicroservice);

            const result = await controller.create(dto);

            expect(serviceMock.create).toHaveBeenCalledWith(dto);
            expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('initial-ms', {
                serviceName: mockMicroservice.name,
                template: template.name,
            });
            expect(result).toBeInstanceOf(MicroserviceResponseDto);
            expect(result).toMatchObject({
                _id: mockMicroservice.id,
                name: mockMicroservice.name,
                createdBy: createdBy.toString(),
                template: template.name,
                sourceRepoUrl: mockMicroservice.sourceRepoUrl,
            });
        });

        it('serialises ObjectId references as strings', async () => {
            serviceMock.create.mockResolvedValue({ ...mockMicroservice, lastDeploy });

            const result = await controller.create({} as CreateMicroserviceDto);

            expect(typeof result.createdBy).toBe('string');
            expect(typeof result.template).toBe('string');
            expect(result.lastDeploy).toBe(lastDeploy.toString());
        });

        it('leaves lastDeploy undefined for a service that has never deployed', async () => {
            serviceMock.create.mockResolvedValue(mockMicroservice);

            const result = await controller.create({} as CreateMicroserviceDto);

            expect(result.lastDeploy).toBeUndefined();
        });
    });

    describe('findPaginated', () => {
        it('delegates to the service and returns the paginated response', async () => {
            const query: MicroserviceQueryDto = { page: 1, limit: 10, sort: '-createdAt' };
            const paginated = new PaginatedMicroserviceResponseDto(
                [mockMicroservice],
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
        it('looks up by id and returns a MicroserviceResponseDto', async () => {
            serviceMock.findOne.mockResolvedValue(mockMicroservice);

            const result = await controller.findOne(mockMicroservice.id);

            expect(serviceMock.findOne).toHaveBeenCalledWith({ _id: mockMicroservice.id });
            expect(result).toBeInstanceOf(MicroserviceResponseDto);
            expect(result._id).toBe(mockMicroservice.id);
        });
    });

    describe('update', () => {
        const dto: UpdateMicroserviceDto = {
            sourceRepoUrl: 'https://github.com/example/renamed-api',
        };

        it('updates the source repository url and returns the updated microservice', async () => {
            serviceMock.update.mockResolvedValue({ ...mockMicroservice, ...dto });

            const result = await controller.update(mockMicroservice.name, dto);

            expect(serviceMock.update).toHaveBeenCalledWith({ name: mockMicroservice.name }, dto);
            expect(result).toBeInstanceOf(MicroserviceResponseDto);
            expect(result.sourceRepoUrl).toBe(dto.sourceRepoUrl);
        });

        it('does not trigger a Jenkins job', async () => {
            serviceMock.update.mockResolvedValue({ ...mockMicroservice, ...dto });

            await controller.update(mockMicroservice.name, dto);

            expect(jenkinsServiceMock.triggerJob).not.toHaveBeenCalled();
        });

        it('propagates a not-found error from the service', async () => {
            const error = new Error('Microservice not found');
            serviceMock.update.mockRejectedValueOnce(error);

            await expect(controller.update(mockMicroservice.name, dto)).rejects.toBe(error);
        });
    });

    describe('delete', () => {
        it('deletes by id, triggers the delete job, and returns nothing', async () => {
            serviceMock.delete.mockResolvedValue(mockMicroservice);

            const result = await controller.delete(mockMicroservice.id);

            expect(serviceMock.delete).toHaveBeenCalledWith({ _id: mockMicroservice.id });
            expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('destroy-ms', {
                serviceName: mockMicroservice.name,
            });
            expect(result).toBeUndefined();
        });
    });
});
