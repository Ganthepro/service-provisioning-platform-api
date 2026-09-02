import { Test, TestingModule } from '@nestjs/testing';
import { TemplatesController } from './templates.controller';
import { TemplatesService } from './templates.service';
import {
    CreateTemplateDto,
    PaginatedTemplateResponseDto,
    TemplateQueryDto,
    TemplateResponseDto,
    UpdateTemplateDto,
} from './dtos';

const mockTemplate = {
    id: '507f1f77bcf86cd799439011',
    name: 'nestjs-starter',
    repositoryUrl: 'https://github.com/example/nestjs-starter',
    createdAt: new Date('2026-07-21T00:00:00.000Z'),
    updatedAt: new Date('2026-07-21T00:00:00.000Z'),
};

describe('TemplatesController', () => {
    let controller: TemplatesController;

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
            controllers: [TemplatesController],
            providers: [
                {
                    provide: TemplatesService,
                    useValue: serviceMock,
                },
            ],
        }).compile();

        controller = module.get<TemplatesController>(TemplatesController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('create', () => {
        it('creates a template and returns a TemplateResponseDto', async () => {
            const dto: CreateTemplateDto = {
                repositoryUrl: mockTemplate.repositoryUrl,
            };
            serviceMock.create.mockResolvedValue(mockTemplate);

            const result = await controller.create(dto);

            expect(serviceMock.create).toHaveBeenCalledWith(dto);
            expect(result).toBeInstanceOf(TemplateResponseDto);
            expect(result).toMatchObject({
                _id: mockTemplate.id,
                name: mockTemplate.name,
                repositoryUrl: mockTemplate.repositoryUrl,
            });
        });
    });

    describe('findPaginated', () => {
        it('delegates to the service and returns the paginated response', async () => {
            const query: TemplateQueryDto = { page: 1, limit: 10, sort: '-createdAt' };
            const paginated = new PaginatedTemplateResponseDto([mockTemplate], 1, 10, 1);
            serviceMock.findPaginated.mockResolvedValue(paginated);

            const result = await controller.findPaginated(query);

            expect(serviceMock.findPaginated).toHaveBeenCalledWith(query);
            expect(result).toBe(paginated);
        });
    });

    describe('findOne', () => {
        it('looks up by id and returns a TemplateResponseDto', async () => {
            serviceMock.findOne.mockResolvedValue(mockTemplate);

            const result = await controller.findOne(mockTemplate.id);

            expect(serviceMock.findOne).toHaveBeenCalledWith({ _id: mockTemplate.id });
            expect(result).toBeInstanceOf(TemplateResponseDto);
            expect(result._id).toBe(mockTemplate.id);
        });
    });

    describe('update', () => {
        it('updates by id with { new: true } and returns a TemplateResponseDto', async () => {
            // The name follows the repository URL, so a rename means pointing
            // the template at a different repository.
            const dto: UpdateTemplateDto = {
                repositoryUrl: 'https://github.com/example/nestjs-starter-v2.git',
            };
            const updated = { ...mockTemplate, repositoryUrl: dto.repositoryUrl };
            serviceMock.update.mockResolvedValue(updated);

            const result = await controller.update(mockTemplate.id, dto);

            expect(serviceMock.update).toHaveBeenCalledWith(
                { _id: mockTemplate.id },
                dto,
                { new: true },
            );
            expect(result).toBeInstanceOf(TemplateResponseDto);
            expect(result.name).toBe('nestjs-starter-v2');
        });
    });

    describe('delete', () => {
        it('deletes by id and returns nothing', async () => {
            serviceMock.delete.mockResolvedValue(undefined);

            const result = await controller.delete(mockTemplate.id);

            expect(serviceMock.delete).toHaveBeenCalledWith({ _id: mockTemplate.id });
            expect(result).toBeUndefined();
        });
    });
});
