import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { DestroyJobService } from './destroy-job.service';
import { DestroyJob } from './destroy-job.schema';
import { CreateDestroyJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobType } from '../enums/job-type.enum';
import { Status } from 'src/shared/enum/status.enum';

const JOB_ID = '507f1f77bcf86cd799439013';

describe('DestroyJobService', () => {
  let service: DestroyJobService;

  const modelMock = {};

  const jobTriggerServiceMock = {
    trigger: jest.fn(),
    update: jest.fn(),
  };

  const dto: CreateDestroyJobDto = { serviceName: 'billing-api' };

  beforeEach(async () => {
    jest.clearAllMocks();
    jobTriggerServiceMock.trigger.mockResolvedValue({ id: JOB_ID });
    jobTriggerServiceMock.update.mockResolvedValue({ id: JOB_ID });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DestroyJobService,
        { provide: getModelToken(DestroyJob.name), useValue: modelMock },
        { provide: JobTriggerService, useValue: jobTriggerServiceMock },
      ],
    }).compile();

    service = module.get<DestroyJobService>(DestroyJobService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('trigger', () => {
    // Destroy needs no lookups — the service name is all the pipeline takes.
    it('records and triggers from the service name alone', async () => {
      await service.trigger(dto);

      expect(jobTriggerServiceMock.trigger).toHaveBeenCalledWith(
        modelMock,
        {
          type: JobType.Destroy,
          serviceName: 'billing-api',
        },
        {
          serviceName: 'billing-api',
        },
      );
    });
  });

  describe('updateStatus', () => {
    // A successful destroy does not remove the Microservice record.
    it('writes the status and nothing else', async () => {
      await service.updateStatus(JOB_ID, Status.Success);

      expect(jobTriggerServiceMock.update).toHaveBeenCalledWith(
        modelMock,
        JOB_ID,
        {
          status: Status.Success,
        },
      );
    });
  });
});
