import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
    BadRequestException,
    InternalServerErrorException,
    NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError } from 'mongoose';
import { TemplatesService } from './templates.service';
import { Template } from './templates.schema';
import { CreateTemplateDto } from './dtos/create-template.dto';
import { PaginatedTemplateResponseDto, TemplateQueryDto } from './dtos';

const mockTemplate = {
    id: '507f1f77bcf86cd799439011',
    name: 'nestjs-service',
    repoUrl: 'https://github.com/acme/nestjs-service-template',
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

describe('TemplatesService', () => {
    let service: TemplatesService;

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
                TemplatesService,
                {
                    provide: getModelToken(Template.name),
                    useValue: modelMock,
                },
            ],
        }).compile();

        service = module.get<TemplatesService>(TemplatesService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('create', () => {
        const dto: CreateTemplateDto = {
            name: mockTemplate.name,
            repoUrl: mockTemplate.repoUrl,
        };

        it('creates and returns the template', async () => {
            modelMock.create.mockResolvedValue(mockTemplate);

            await expect(service.create(dto)).resolves.toEqual(mockTemplate);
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
        it('returns the matching template', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockTemplate),
            });

            await expect(service.findOne({ _id: mockTemplate.id })).resolves.toEqual(
                mockTemplate,
            );
            expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockTemplate.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.findOne({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOne.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.findOne({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });

    describe('findPaginated', () => {
        const query: TemplateQueryDto = { page: 1, limit: 10, sort: '-createdAt' };

        it('returns a paginated response', async () => {
            modelMock.find.mockReturnValue(createFindQueryMock([mockTemplate], 1));

            const result = await service.findPaginated(query);

            expect(result).toBeInstanceOf(PaginatedTemplateResponseDto);
            expect(result.data).toHaveLength(1);
            expect(result.data[0]).toMatchObject({ name: mockTemplate.name });
            expect(result.meta.total).toBe(1);
            expect(result.meta.currentPage).toBe(1);
            expect(result.meta.pageSize).toBe(10);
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
        const update = { name: 'renamed-template' };
        const options = { new: true };

        it('updates and returns the template', async () => {
            const updated = { ...mockTemplate, name: 'renamed-template' };
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(updated),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).resolves.toEqual(updated);
            expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
                { _id: mockTemplate.id },
                update,
                options,
            );
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).rejects.toBeInstanceOf(NotFoundException);
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndUpdate.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(
                service.update({ _id: mockTemplate.id }, update, options),
            ).rejects.toBeInstanceOf(InternalServerErrorException);
        });
    });

    describe('delete', () => {
        it('deletes the matching template', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockResolvedValue(mockTemplate),
            });

            await expect(service.delete({ _id: mockTemplate.id })).resolves.toBeUndefined();
            expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: mockTemplate.id });
        });

        it('throws NotFoundException when no document matches', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(documentNotFound()),
            });

            await expect(service.delete({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                NotFoundException,
            );
        });

        it('throws InternalServerErrorException on an unexpected error', async () => {
            modelMock.findOneAndDelete.mockReturnValue({
                orFail: jest.fn().mockRejectedValue(new Error('boom')),
            });

            await expect(service.delete({ _id: mockTemplate.id })).rejects.toBeInstanceOf(
                InternalServerErrorException,
            );
        });
    });
});
