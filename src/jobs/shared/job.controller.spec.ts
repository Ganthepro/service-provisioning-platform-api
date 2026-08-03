import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { JobController } from './job.controller';
import { JobService } from './job.service';
import { JobDocument } from './job.schema';
import { JobQueryDto, JobResponseDto, PaginatedJobResponseDto } from './dtos';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';

const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
// Kept as its own const because JobDocument types `id` as `any`.
const JOB_ID = '507f1f77bcf86cd799439013';

const mockJob = {
  id: JOB_ID,
  type: JobType.Deploy,
  status: Status.Success,
  serviceName: 'billing-api',
  service: microserviceId,
  buildNumber: 42,
  createdAt: new Date('2026-07-21T00:00:00.000Z'),
  updatedAt: new Date('2026-07-21T00:00:00.000Z'),
} as unknown as JobDocument;

describe('JobController', () => {
  let controller: JobController;

  const serviceMock = {
    findOne: jest.fn(),
    findPaginated: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobController],
      providers: [{ provide: JobService, useValue: serviceMock }],
    }).compile();

    controller = module.get<JobController>(JobController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // Triggering and status callbacks live on the per-type controllers.
  it('exposes no trigger or status handler', () => {
    const handlers = controller as Partial<
      Record<'create' | 'updateStatus', unknown>
    >;

    expect(handlers.create).toBeUndefined();
    expect(handlers.updateStatus).toBeUndefined();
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

      const result = await controller.findOne(JOB_ID);

      expect(serviceMock.findOne).toHaveBeenCalledWith({ _id: JOB_ID });
      expect(result).toBeInstanceOf(JobResponseDto);
      expect(result._id).toBe(JOB_ID);
    });

    // The Jenkins job name is the JobType value verbatim.
    it('builds the job url from the job type', async () => {
      serviceMock.findOne.mockResolvedValue({
        ...mockJob,
        type: JobType.Initialize,
      });

      const result = await controller.findOne(JOB_ID);

      expect(result.jobUrl).toContain('/job/initialize/42');
    });
  });

  describe('delete', () => {
    it('deletes by id and returns nothing', async () => {
      serviceMock.delete.mockResolvedValue(mockJob);

      const result = await controller.delete(JOB_ID);

      expect(serviceMock.delete).toHaveBeenCalledWith({ _id: JOB_ID });
      expect(result).toBeUndefined();
    });
  });
});
