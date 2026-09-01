import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { DeployJobService } from './deploy-job.service';
import { DeployJob } from './deploy-job.schema';
import { CreateDeployJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobType } from '../enums/job-type.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { GrafanaService } from 'src/grafana/grafana.service';
import { Environment } from 'src/shared/enum/environment.enum';
import { Status } from 'src/shared/enum/status.enum';

const triggeredBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const JOB_ID = '507f1f77bcf86cd799439013';
const DIGEST =
  'sha256:5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03';

describe('DeployJobService', () => {
  let service: DeployJobService;

  const modelMock = {};

  const jobTriggerServiceMock = {
    trigger: jest.fn(),
    update: jest.fn(),
    findOne: jest.fn(),
  };

  const microservicesServiceMock = {
    findOne: jest.fn(),
  };

  const grafanaServiceMock = {
    createDashboard: jest.fn(),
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
    microservicesServiceMock.findOne.mockResolvedValue({
      id: microserviceId.toString(),
      name: 'billing-api',
    });
    jobTriggerServiceMock.trigger.mockResolvedValue({ id: JOB_ID });
    jobTriggerServiceMock.update.mockResolvedValue({ id: JOB_ID });
    grafanaServiceMock.createDashboard.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeployJobService,
        { provide: getModelToken(DeployJob.name), useValue: modelMock },
        { provide: JobTriggerService, useValue: jobTriggerServiceMock },
        { provide: MicroservicesService, useValue: microservicesServiceMock },
        { provide: GrafanaService, useValue: grafanaServiceMock },
      ],
    }).compile();

    service = module.get<DeployJobService>(DeployJobService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    // Scoping to the discriminator model is JobTriggerService's job, not this
    // one's — verify only that the id and model reach it.
    it('delegates to JobTriggerService.findOne with the deploy model', async () => {
      jobTriggerServiceMock.findOne.mockResolvedValue({ id: JOB_ID });

      const result = await service.findOne(JOB_ID);

      expect(jobTriggerServiceMock.findOne).toHaveBeenCalledWith(
        modelMock,
        JOB_ID,
      );
      expect(result).toEqual({ id: JOB_ID });
    });
  });

  describe('trigger', () => {
    it('resolves the microservice id to a name', async () => {
      await service.trigger(dto);

      expect(microservicesServiceMock.findOne).toHaveBeenCalledWith({
        _id: microserviceId.toString(),
      });
    });

    it('records every deploy-specific field on the document', async () => {
      await service.trigger(dto);

      expect(jobTriggerServiceMock.trigger).toHaveBeenCalledWith(
        modelMock,
        {
          type: JobType.Deploy,
          serviceName: 'billing-api',
          service: microserviceId.toString(),
          triggeredBy: triggeredBy.toString(),
          targetEnv: Environment.Development,
          version: '1.4.2',
          digest: DIGEST,
        },
        expect.anything(),
      );
    });

    it('sends the deploy pipeline parameters', async () => {
      await service.trigger(dto);

      expect(jobTriggerServiceMock.trigger).toHaveBeenCalledWith(
        modelMock,
        expect.anything(),
        {
          serviceName: 'billing-api',
          packageVersion: '1.4.2',
          packageDigest: DIGEST,
          environment: Environment.Development,
        },
      );
    });

    it('propagates a missing microservice', async () => {
      const error = new Error('Microservice not found');
      microservicesServiceMock.findOne.mockRejectedValueOnce(error);

      await expect(service.trigger(dto)).rejects.toBe(error);
      expect(jobTriggerServiceMock.trigger).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    // Unlike initialize, a failed deploy touches no other records.
    it('writes the status and nothing else', async () => {
      await service.updateStatus(JOB_ID, Status.Failure);

      expect(jobTriggerServiceMock.update).toHaveBeenCalledWith(
        modelMock,
        JOB_ID,
        {
          status: Status.Failure,
        },
      );
    });
  });
});
