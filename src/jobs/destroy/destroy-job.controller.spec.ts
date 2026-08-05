import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { DestroyJobController } from './destroy-job.controller';
import { DestroyJobService } from './destroy-job.service';
import { DestroyJobDocument } from './destroy-job.schema';
import { CreateDestroyJobDto, DestroyJobResponseDto } from './dtos';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';

const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const JOB_ID = '507f1f77bcf86cd799439013';

const mockJob = {
  id: JOB_ID,
  type: JobType.Destroy,
  status: Status.Running,
  serviceName: 'billing-api',
  buildNumber: 42,
  createdAt: new Date('2026-07-21T00:00:00.000Z'),
} as unknown as DestroyJobDocument;

describe('DestroyJobController', () => {
  let controller: DestroyJobController;

  const serviceMock = {
    trigger: jest.fn(),
    updateStatus: jest.fn(),
    findOne: jest.fn(),
  };

  const dto: CreateDestroyJobDto = {
    microserviceId: microserviceId.toString(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    serviceMock.trigger.mockResolvedValue(mockJob);
    serviceMock.updateStatus.mockResolvedValue(mockJob);
    serviceMock.findOne.mockResolvedValue(mockJob);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DestroyJobController],
      providers: [{ provide: DestroyJobService, useValue: serviceMock }],
    }).compile();

    controller = module.get<DestroyJobController>(DestroyJobController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('delegates to the service and returns a DestroyJobResponseDto', async () => {
      const result = await controller.create(dto);

      expect(serviceMock.trigger).toHaveBeenCalledWith(dto);
      expect(result).toBeInstanceOf(DestroyJobResponseDto);
      expect(result).toMatchObject({
        _id: JOB_ID,
        type: JobType.Destroy,
        serviceName: 'billing-api',
      });
      expect(result.jobUrl).toContain('/job/destroy/42');
    });
  });

  describe('findOne', () => {
    it('looks up by id and returns a DestroyJobResponseDto', async () => {
      const result = await controller.findOne(JOB_ID);

      expect(serviceMock.findOne).toHaveBeenCalledWith(JOB_ID);
      expect(result).toBeInstanceOf(DestroyJobResponseDto);
      expect(result).toMatchObject({ _id: JOB_ID });
    });

    it('propagates a not-found error for an unknown job', async () => {
      const error = new Error('Job not found');
      serviceMock.findOne.mockRejectedValueOnce(error);

      await expect(controller.findOne(JOB_ID)).rejects.toBe(error);
    });
  });

  describe('updateStatus', () => {
    it('applies the status the pipeline reported', async () => {
      serviceMock.updateStatus.mockResolvedValue({
        ...mockJob,
        status: Status.Success,
      });

      const result = await controller.updateStatus(
        { status: Status.Success, buildNumber: 42 },
        JOB_ID,
      );

      expect(serviceMock.updateStatus).toHaveBeenCalledWith(
        JOB_ID,
        Status.Success,
        42,
      );
      expect(result.status).toBe(Status.Success);
    });
  });
});
