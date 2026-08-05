import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { NotFoundException } from '@nestjs/common';
import { DestroyJobService } from './destroy-job.service';
import { DestroyJob } from './destroy-job.schema';
import { CreateDestroyJobDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobType } from '../enums/job-type.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { Status } from 'src/shared/enum/status.enum';

const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const JOB_ID = '507f1f77bcf86cd799439013';
const BUILD_NUMBER = 42;

describe('DestroyJobService', () => {
  let service: DestroyJobService;

  const modelMock = {};

  const jobTriggerServiceMock = {
    trigger: jest.fn(),
    update: jest.fn(),
    findOne: jest.fn(),
  };

  const microservicesServiceMock = {
    findOne: jest.fn(),
    delete: jest.fn(),
  };

  const dto: CreateDestroyJobDto = {
    microserviceId: microserviceId.toString(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    microservicesServiceMock.findOne.mockResolvedValue({
      id: microserviceId.toString(),
      name: 'billing-api',
    });
    microservicesServiceMock.delete.mockResolvedValue({
      id: microserviceId.toString(),
    });
    jobTriggerServiceMock.trigger.mockResolvedValue({ id: JOB_ID });
    jobTriggerServiceMock.update.mockResolvedValue({
      id: JOB_ID,
      serviceName: 'billing-api',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DestroyJobService,
        { provide: getModelToken(DestroyJob.name), useValue: modelMock },
        { provide: JobTriggerService, useValue: jobTriggerServiceMock },
        { provide: MicroservicesService, useValue: microservicesServiceMock },
      ],
    }).compile();

    service = module.get<DestroyJobService>(DestroyJobService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('delegates to JobTriggerService.findOne with the destroy model', async () => {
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
    // The pipeline tears down by name, so the id has to be resolved first.
    it('resolves the microservice id to a name', async () => {
      await service.trigger(dto);

      expect(microservicesServiceMock.findOne).toHaveBeenCalledWith({
        _id: microserviceId.toString(),
      });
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
    it('writes the status and build number through', async () => {
      await service.updateStatus(JOB_ID, Status.Running, BUILD_NUMBER);

      expect(jobTriggerServiceMock.update).toHaveBeenCalledWith(
        modelMock,
        JOB_ID,
        {
          status: Status.Running,
          buildNumber: BUILD_NUMBER,
        },
      );
    });

    // A successful destroy means the microservice is actually gone.
    it('removes the microservice on success', async () => {
      await service.updateStatus(JOB_ID, Status.Success, BUILD_NUMBER);

      expect(microservicesServiceMock.delete).toHaveBeenCalledWith({
        name: 'billing-api',
      });
    });

    it('keeps the microservice on any other status', async () => {
      await service.updateStatus(JOB_ID, Status.Failure);

      expect(microservicesServiceMock.delete).not.toHaveBeenCalled();
    });

    // The pipeline only needs to know its status was recorded.
    it('still reports the status when the cleanup fails', async () => {
      microservicesServiceMock.delete.mockRejectedValueOnce(
        new NotFoundException('Microservice not found'),
      );

      await expect(
        service.updateStatus(JOB_ID, Status.Success, BUILD_NUMBER),
      ).resolves.toMatchObject({ id: JOB_ID });
    });
  });
});
