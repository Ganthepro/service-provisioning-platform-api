import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { BuildJobController } from './build-job.controller';
import { BuildJobService } from './build-job.service';
import { BuildJobDocument } from './build-job.schema';
import { BuildJobResponseDto, CreateBuildJobDto } from './dtos';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';

const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const JOB_ID = '507f1f77bcf86cd799439013';

const mockJob = {
  id: JOB_ID,
  type: JobType.Build,
  status: Status.Running,
  serviceName: 'billing-api',
  service: microserviceId,
  version: '1.4.2',
  branch: 'main',
  buildNumber: 42,
  createdAt: new Date('2026-07-21T00:00:00.000Z'),
} as unknown as BuildJobDocument;

describe('BuildJobController', () => {
  let controller: BuildJobController;

  const serviceMock = {
    trigger: jest.fn(),
    updateStatus: jest.fn(),
    findOne: jest.fn(),
  };

  const dto: CreateBuildJobDto = {
    microserviceId: microserviceId.toString(),
    version: '1.4.2',
    branch: 'main',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    serviceMock.trigger.mockResolvedValue(mockJob);
    serviceMock.updateStatus.mockResolvedValue(mockJob);
    serviceMock.findOne.mockResolvedValue(mockJob);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BuildJobController],
      providers: [{ provide: BuildJobService, useValue: serviceMock }],
    }).compile();

    controller = module.get<BuildJobController>(BuildJobController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('delegates to the service and returns a BuildJobResponseDto', async () => {
      const result = await controller.create(dto);

      expect(serviceMock.trigger).toHaveBeenCalledWith(dto);
      expect(result).toBeInstanceOf(BuildJobResponseDto);
      expect(result).toMatchObject({
        _id: JOB_ID,
        type: JobType.Build,
        service: microserviceId.toString(),
        version: '1.4.2',
        branch: 'main',
      });
      expect(result.jobUrl).toContain('/job/build/42');
    });
  });

  describe('findOne', () => {
    it('looks up by id and returns a BuildJobResponseDto', async () => {
      const result = await controller.findOne(JOB_ID);

      expect(serviceMock.findOne).toHaveBeenCalledWith(JOB_ID);
      expect(result).toBeInstanceOf(BuildJobResponseDto);
      expect(result).toMatchObject({ _id: JOB_ID, branch: 'main' });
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

      const result = await controller.updateStatus(
        { status: Status.Failure, buildNumber: 42 },
        JOB_ID,
      );

      expect(serviceMock.updateStatus).toHaveBeenCalledWith(
        JOB_ID,
        Status.Failure,
        42,
      );
      expect(result.status).toBe(Status.Failure);
    });
  });
});
