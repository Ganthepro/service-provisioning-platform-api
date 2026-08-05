import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { InitializeJobController } from './initialize-job.controller';
import { InitializeJobService } from './initialize-job.service';
import { InitializeJobDocument } from './initialize-job.schema';
import {
  CreateInitializeJobDto,
  InitializeJobResponseDto,
  UpdateInitializeJobStatusDto,
} from './dtos';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';

const createdBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const templateId = new Types.ObjectId('507f1f77bcf86cd799439012');
const JOB_ID = '507f1f77bcf86cd799439013';

const mockJob = {
  id: JOB_ID,
  type: JobType.Initialize,
  status: Status.Running,
  serviceName: 'billing-api',
  service: microserviceId,
  triggeredBy: createdBy,
  template: templateId,
  buildNumber: 42,
  createdAt: new Date('2026-07-21T00:00:00.000Z'),
} as unknown as InitializeJobDocument;

describe('InitializeJobController', () => {
  let controller: InitializeJobController;

  const serviceMock = {
    trigger: jest.fn(),
    updateStatus: jest.fn(),
    findOne: jest.fn(),
  };

  const dto: CreateInitializeJobDto = {
    serviceName: 'billing-api',
    templateId: templateId.toString(),
    createdBy: createdBy.toString(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    serviceMock.trigger.mockResolvedValue(mockJob);
    serviceMock.updateStatus.mockResolvedValue(mockJob);
    serviceMock.findOne.mockResolvedValue(mockJob);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [InitializeJobController],
      providers: [{ provide: InitializeJobService, useValue: serviceMock }],
    }).compile();

    controller = module.get<InitializeJobController>(InitializeJobController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('delegates to the service and returns an InitializeJobResponseDto', async () => {
      const result = await controller.create(dto);

      expect(serviceMock.trigger).toHaveBeenCalledWith(dto);
      expect(result).toBeInstanceOf(InitializeJobResponseDto);
      expect(result).toMatchObject({
        _id: JOB_ID,
        type: JobType.Initialize,
        serviceName: 'billing-api',
        service: microserviceId.toString(),
        triggeredBy: createdBy.toString(),
        template: templateId.toString(),
      });
      expect(result.jobUrl).toContain('/job/initialize/42');
    });
  });

  describe('findOne', () => {
    it('looks up by id and returns an InitializeJobResponseDto', async () => {
      const result = await controller.findOne(JOB_ID);

      expect(serviceMock.findOne).toHaveBeenCalledWith(JOB_ID);
      expect(result).toBeInstanceOf(InitializeJobResponseDto);
      expect(result).toMatchObject({
        _id: JOB_ID,
        template: templateId.toString(),
      });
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
        status: Status.Failure,
      });
      const dto: UpdateInitializeJobStatusDto = { status: Status.Failure };

      const result = await controller.updateStatus(dto, JOB_ID);

      expect(serviceMock.updateStatus).toHaveBeenCalledWith(JOB_ID, dto);
      expect(result).toBeInstanceOf(InitializeJobResponseDto);
      expect(result.status).toBe(Status.Failure);
    });

    // The repo urls ride along on the callback; the service, not the
    // controller, decides what to do with them.
    it('passes the repository urls straight through', async () => {
      const dto: UpdateInitializeJobStatusDto = {
        status: Status.Success,
        sourceRepoUrl: 'https://github.com/example/billing-api',
        configRepoUrl: 'https://github.com/example/billing-api-config',
        buildNumber: 42,
      };

      await controller.updateStatus(dto, JOB_ID);

      expect(serviceMock.updateStatus).toHaveBeenCalledWith(JOB_ID, dto);
    });

    it('propagates a rejected status callback', async () => {
      const error = new Error(
        'sourceRepoUrl and configRepoUrl must be provided',
      );
      serviceMock.updateStatus.mockRejectedValueOnce(error);

      await expect(
        controller.updateStatus({ status: Status.Success }, JOB_ID),
      ).rejects.toBe(error);
    });
  });
});
