import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError, Types } from 'mongoose';
import { JobService } from './job.service';
import { Job } from './job.schema';
import { JobQueryDto, PaginatedJobResponseDto } from './dtos';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';

const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');

const mockJob = {
  id: '507f1f77bcf86cd799439013',
  type: JobType.Deploy,
  status: Status.Success,
  serviceName: 'billing-api',
  service: microserviceId,
  buildNumber: 42,
  createdAt: new Date('2026-07-21T00:00:00.000Z'),
  updatedAt: new Date('2026-07-21T00:00:00.000Z'),
};

// A chainable query mock for `find()` that PaginationFeatures consumes.
const createFindQueryMock = (documents: unknown[], total: number) => {
  const query: Record<string, unknown> = {};
  query.find = jest.fn().mockReturnValue(query);
  query.skip = jest.fn().mockReturnValue(query);
  query.limit = jest.fn().mockReturnValue(query);
  query.sort = jest.fn().mockReturnValue(query);
  query.populate = jest.fn().mockReturnValue(query);
  query.clone = jest.fn().mockReturnValue(query);
  query.countDocuments = jest.fn().mockResolvedValue(total);
  query.then = (
    resolve: (value: unknown) => unknown,
    reject: (reason: unknown) => unknown,
  ) => Promise.resolve(documents).then(resolve, reject);
  return query;
};

const createPopulatedQueryMock = (orFail: jest.Mock) => {
  const query: Record<string, unknown> = { orFail };
  query.populate = jest.fn().mockReturnValue(query);
  return query;
};

const documentNotFound = () =>
  new MongooseError.DocumentNotFoundError('filter');

/** The filter PaginationFeatures passed to `find()`, typed for the linter. */
const filterOf = (findQuery: Record<string, unknown>) =>
  (
    (findQuery.find as jest.Mock).mock.calls as Record<string, unknown>[][]
  )[0][0];

describe('JobService', () => {
  let service: JobService;

  const modelMock = {
    findOne: jest.fn(),
    find: jest.fn(),
    findOneAndDelete: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobService,
        { provide: getModelToken(Job.name), useValue: modelMock },
      ],
    }).compile();

    service = module.get<JobService>(JobService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('returns the matching job', async () => {
      modelMock.findOne.mockReturnValue(
        createPopulatedQueryMock(jest.fn().mockResolvedValue(mockJob)),
      );

      await expect(service.findOne({ _id: mockJob.id })).resolves.toEqual(
        mockJob,
      );
      expect(modelMock.findOne).toHaveBeenCalledWith({ _id: mockJob.id });
    });

    it('throws NotFoundException when no document matches', async () => {
      modelMock.findOne.mockReturnValue(
        createPopulatedQueryMock(
          jest.fn().mockRejectedValue(documentNotFound()),
        ),
      );

      await expect(service.findOne({ _id: mockJob.id })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws InternalServerErrorException on an unexpected error', async () => {
      modelMock.findOne.mockReturnValue(
        createPopulatedQueryMock(
          jest.fn().mockRejectedValue(new Error('boom')),
        ),
      );

      await expect(service.findOne({ _id: mockJob.id })).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  describe('findPaginated', () => {
    const query: JobQueryDto = { page: 1, limit: 10, sort: '-createdAt' };

    // The base model spans all four discriminators in one collection.
    it('returns a paginated response across every job type', async () => {
      modelMock.find.mockReturnValue(
        createFindQueryMock(
          [mockJob, { ...mockJob, id: 'x', type: JobType.Destroy }],
          2,
        ),
      );

      const result = await service.findPaginated(query);

      expect(result).toBeInstanceOf(PaginatedJobResponseDto);
      expect(result.data).toHaveLength(2);
      expect(result.data.map((job) => job.type)).toEqual([
        JobType.Deploy,
        JobType.Destroy,
      ]);
      expect(result.meta.total).toBe(2);
    });

    it('does not filter on optional query fields that were not supplied', async () => {
      const findQuery = createFindQueryMock([mockJob], 1);
      modelMock.find.mockReturnValue(findQuery);

      await service.findPaginated({
        ...query,
        query: undefined,
        type: undefined,
        status: undefined,
        service: undefined,
      });

      // Asserted on the key set because Jest's argument equality treats
      // `{ status: undefined }` and `{}` as equal.
      const filter = filterOf(findQuery);
      expect(Object.keys(filter)).toEqual([]);
    });

    it('filters by job type when supplied', async () => {
      const findQuery = createFindQueryMock([mockJob], 1);
      modelMock.find.mockReturnValue(findQuery);

      await service.findPaginated({
        ...query,
        query: undefined,
        type: JobType.Build,
      });

      const filter = filterOf(findQuery);
      expect(filter).toStrictEqual({ type: JobType.Build });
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
      modelMock.findOneAndDelete.mockReturnValue({
        orFail: jest.fn().mockResolvedValue(mockJob),
      });

      await expect(service.delete({ _id: mockJob.id })).resolves.toEqual(
        mockJob,
      );
      expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({
        _id: mockJob.id,
      });
    });

    it('throws NotFoundException when no document matches', async () => {
      modelMock.findOneAndDelete.mockReturnValue({
        orFail: jest.fn().mockRejectedValue(documentNotFound()),
      });

      await expect(service.delete({ _id: mockJob.id })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
