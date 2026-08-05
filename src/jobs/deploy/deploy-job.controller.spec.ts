import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { DeployJobController } from './deploy-job.controller';
import { DeployJobService } from './deploy-job.service';
import { DeployJobDocument } from './deploy-job.schema';
import { CreateDeployJobDto, DeployJobResponseDto } from './dtos';
import { JobType } from '../enums/job-type.enum';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';

const triggeredBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const JOB_ID = '507f1f77bcf86cd799439013';
const DIGEST =
  'sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03';

const mockJob = {
  id: JOB_ID,
  type: JobType.Deploy,
  status: Status.Running,
  serviceName: 'billing-api',
  service: microserviceId,
  triggeredBy,
  targetEnv: Environment.Development,
  version: '1.4.2',
  digest: DIGEST,
  buildNumber: 42,
  createdAt: new Date('2026-07-21T00:00:00.000Z'),
} as unknown as DeployJobDocument;

describe('DeployJobController', () => {
  let controller: DeployJobController;

  const serviceMock = {
    trigger: jest.fn(),
    updateStatus: jest.fn(),
    findOne: jest.fn(),
  };

  const dto: CreateDeployJobDto = {
    targetEnv: Environment.Development,
    deployedBy: triggeredBy.toString(),
    service: microserviceId.toString(),
    version: '1.4.2',
    digest: DIGEST,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    serviceMock.trigger.mockResolvedValue(mockJob);
    serviceMock.updateStatus.mockResolvedValue(mockJob);
    serviceMock.findOne.mockResolvedValue(mockJob);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DeployJobController],
      providers: [{ provide: DeployJobService, useValue: serviceMock }],
    }).compile();

    controller = module.get<DeployJobController>(DeployJobController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('delegates to the service and returns a DeployJobResponseDto', async () => {
      const result = await controller.create(dto);

      expect(serviceMock.trigger).toHaveBeenCalledWith(dto);
      expect(result).toBeInstanceOf(DeployJobResponseDto);
      expect(result).toMatchObject({
        _id: JOB_ID,
        type: JobType.Deploy,
        serviceName: 'billing-api',
        service: microserviceId.toString(),
        triggeredBy: triggeredBy.toString(),
        targetEnv: Environment.Development,
        version: '1.4.2',
        digest: DIGEST,
      });
    });

    it('builds the job url from the deploy job type', async () => {
      const result = await controller.create(dto);

      expect(result.jobUrl).toContain('/job/deploy/42');
    });

    it('propagates a trigger failure', async () => {
      const error = new Error('jenkins down');
      serviceMock.trigger.mockRejectedValueOnce(error);

      await expect(controller.create(dto)).rejects.toBe(error);
    });
  });

  describe('findOne', () => {
    it('looks up by id and returns a DeployJobResponseDto', async () => {
      const result = await controller.findOne(JOB_ID);

      expect(serviceMock.findOne).toHaveBeenCalledWith(JOB_ID);
      expect(result).toBeInstanceOf(DeployJobResponseDto);
      expect(result).toMatchObject({ _id: JOB_ID, digest: DIGEST });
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
      expect(result).toBeInstanceOf(DeployJobResponseDto);
      expect(result.status).toBe(Status.Success);
    });

    it('propagates a not-found error for an unknown job', async () => {
      const error = new Error('Job not found');
      serviceMock.updateStatus.mockRejectedValueOnce(error);

      await expect(
        controller.updateStatus({ status: Status.Failure }, JOB_ID),
      ).rejects.toBe(error);
    });
  });
});
