import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { MicroservicesController } from './microservices.controller';
import { MicroservicesService } from './microservices.service';
import {
    CreateMicroserviceDto,
    MicroserviceQueryDto,
    MicroserviceResponseDto,
    PaginatedMicroserviceResponseDto,
    UpdateMicroserviceDto,
} from './dtos';

const createdBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const template = new Types.ObjectId('507f1f77bcf86cd799439012');
const lastDeploy = new Types.ObjectId('507f1f77bcf86cd799439013');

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
        findOne: jest.fn(),
        findPaginated: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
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
                template: template.toString(),
            };
            serviceMock.create.mockResolvedValue(mockMicroservice);

            const result = await controller.create(dto);

            expect(serviceMock.create).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(MicroserviceResponseDto);
            expect(result).toMatchObject({
                _id: mockMicroservice.id,
                name: mockMicroservice.name,
                createdBy: createdBy.toString(),
                template: template.toString(),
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
        it('updates by id with { new: true } and returns a MicroserviceResponseDto', async () => {
            const dto: UpdateMicroserviceDto = { sourceRepoUrl: 'https://github.com/example/billing-api-v2' };
            const updated = { ...mockMicroservice, sourceRepoUrl: 'https://github.com/example/billing-api-v2' };
            serviceMock.update.mockResolvedValue(updated);

            const result = await controller.update(mockMicroservice.id, dto);

            expect(serviceMock.update).toHaveBeenCalledWith(
                { _id: mockMicroservice.id },
                dto,
                { new: true },
            );
            expect(result).toBeInstanceOf(MicroserviceResponseDto);
            expect(result.sourceRepoUrl).toBe('https://github.com/example/billing-api-v2');
        });
    });

    describe('delete', () => {
        it('deletes by id and returns nothing', async () => {
            serviceMock.delete.mockResolvedValue(undefined);

            const result = await controller.delete(mockMicroservice.id);

            expect(serviceMock.delete).toHaveBeenCalledWith({ _id: mockMicroservice.id });
            expect(result).toBeUndefined();
        });
    });
});
