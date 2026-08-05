import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { BuildJobService } from './build-job.service';
import { BuildJob } from './build-job.schema';
import { CreateBuildJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobType } from '../enums/job-type.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { Status } from 'src/shared/enum/status.enum';

const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const JOB_ID = '507f1f77bcf86cd799439013';

describe('BuildJobService', () => {
  let service: BuildJobService;

  const modelMock = {};

  const jobTriggerServiceMock = {
    trigger: jest.fn(),
    update: jest.fn(),
    findOne: jest.fn(),
  };

  const microservicesServiceMock = {
    findOne: jest.fn(),
  };

  const dto: CreateBuildJobDto = {
    microserviceId: microserviceId.toString(),
    version: '1.4.2',
    branch: 'main',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    microservicesServiceMock.findOne.mockResolvedValue({
      id: microserviceId.toString(),
      name: 'billing-api',
    });
    jobTriggerServiceMock.trigger.mockResolvedValue({ id: JOB_ID });
    jobTriggerServiceMock.update.mockResolvedValue({ id: JOB_ID });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BuildJobService,
        { provide: getModelToken(BuildJob.name), useValue: modelMock },
        { provide: JobTriggerService, useValue: jobTriggerServiceMock },
        { provide: MicroservicesService, useValue: microservicesServiceMock },
      ],
    }).compile();

    service = module.get<BuildJobService>(BuildJobService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('delegates to JobTriggerService.findOne with the build model', async () => {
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
    it('records branch instead of the deploy-only digest', async () => {
      await service.trigger(dto);

      expect(jobTriggerServiceMock.trigger).toHaveBeenCalledWith(
        modelMock,
        {
          type: JobType.Build,
          serviceName: 'billing-api',
          service: microserviceId.toString(),
          version: '1.4.2',
          branch: 'main',
        },
        expect.anything(),
      );
    });

    it('sends the build pipeline parameters', async () => {
      await service.trigger(dto);

      expect(jobTriggerServiceMock.trigger).toHaveBeenCalledWith(
        modelMock,
        expect.anything(),
        {
          serviceName: 'billing-api',
          packageVersion: '1.4.2',
          gitBranch: 'main',
        },
      );
    });
  });

  describe('updateStatus', () => {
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
