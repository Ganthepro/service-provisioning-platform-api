import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { InitializeJobService } from './initialize-job.service';
import { InitializeJob } from './initialize-job.schema';
import { CreateInitializeJobDto, UpdateInitializeJobStatusDto } from './dtos';
import { JobTriggerService } from '../shared/job-trigger.service';
import { JobType } from '../enums/job-type.enum';
import { MicroservicesService } from 'src/microservices/microservices.service';
import { TemplatesService } from 'src/templates/templates.service';
import { Status } from 'src/shared/enum/status.enum';

const createdBy = new Types.ObjectId('507f1f77bcf86cd799439011');
const microserviceId = new Types.ObjectId('507f1f77bcf86cd799439014');
const templateId = new Types.ObjectId('507f1f77bcf86cd799439012');
const JOB_ID = '507f1f77bcf86cd799439013';
const SOURCE_REPO_URL = 'https://github.com/example/billing-api';
const CONFIG_REPO_URL = 'https://github.com/example/billing-api-config';

/** A success callback has to carry both repo urls, so keep the full one to hand. */
const successStatusDto: UpdateInitializeJobStatusDto = {
  status: Status.Success,
  sourceRepoUrl: SOURCE_REPO_URL,
  configRepoUrl: CONFIG_REPO_URL,
};

const failureStatusDto: UpdateInitializeJobStatusDto = {
  status: Status.Failure,
};

describe('InitializeJobService', () => {
  let service: InitializeJobService;

  const modelMock = {};

  const jobTriggerServiceMock = {
    trigger: jest.fn(),
    update: jest.fn(),
    findOne: jest.fn(),
  };

  const microservicesServiceMock = {
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const templatesServiceMock = {
    findOne: jest.fn(),
  };

  const dto: CreateInitializeJobDto = {
    serviceName: 'billing-api',
    templateId: templateId.toString(),
    createdBy: createdBy.toString(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    // The template name is derived from the repository URL, so the fixture
    // carries the URL rather than a stored name.
    templatesServiceMock.findOne.mockResolvedValue({
      id: templateId.toString(),
      repositoryUrl: 'https://github.com/example/nestjs-starter.git',
    });
    microservicesServiceMock.create.mockResolvedValue({
      id: microserviceId.toString(),
      name: 'billing-api',
    });
    microservicesServiceMock.update.mockResolvedValue({
      id: microserviceId.toString(),
      name: 'billing-api',
      sourceRepoUrl: SOURCE_REPO_URL,
      configRepoUrl: CONFIG_REPO_URL,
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
        InitializeJobService,
        { provide: getModelToken(InitializeJob.name), useValue: modelMock },
        { provide: JobTriggerService, useValue: jobTriggerServiceMock },
        { provide: MicroservicesService, useValue: microservicesServiceMock },
        { provide: TemplatesService, useValue: templatesServiceMock },
      ],
    }).compile();

    service = module.get<InitializeJobService>(InitializeJobService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('delegates to JobTriggerService.findOne with the initialize model', async () => {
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
    // The pipeline clones by template name, so the id has to be resolved first.
    it('resolves the template id to a name', async () => {
      await service.trigger(dto);

      expect(templatesServiceMock.findOne).toHaveBeenCalledWith({
        _id: templateId.toString(),
      });
      expect(jobTriggerServiceMock.trigger).toHaveBeenCalledWith(
        modelMock,
        expect.anything(),
        {
          serviceName: 'billing-api',
          template: 'nestjs-starter',
        },
      );
    });

    it('creates the microservice it is provisioning', async () => {
      await service.trigger(dto);

      expect(microservicesServiceMock.create).toHaveBeenCalledWith({
        name: 'billing-api',
        createdBy: createdBy.toString(),
        template: templateId.toString(),
      });
    });

    it('records the job against the microservice it just created', async () => {
      await service.trigger(dto);

      expect(jobTriggerServiceMock.trigger).toHaveBeenCalledWith(
        modelMock,
        {
          type: JobType.Initialize,
          serviceName: 'billing-api',
          service: microserviceId.toString(),
          triggeredBy: createdBy.toString(),
          template: templateId.toString(),
        },
        expect.anything(),
      );
    });

    it('removes the microservice when the trigger fails', async () => {
      const error = new Error('jenkins down');
      jobTriggerServiceMock.trigger.mockRejectedValueOnce(error);

      await expect(service.trigger(dto)).rejects.toBe(error);
      expect(microservicesServiceMock.delete).toHaveBeenCalledWith({
        _id: microserviceId.toString(),
      });
    });
  });

  describe('updateStatus', () => {
    it('writes the status through', async () => {
      await service.updateStatus(JOB_ID, successStatusDto);

      // Only the status reaches the job; the repo urls belong to the microservice.
      expect(jobTriggerServiceMock.update).toHaveBeenCalledWith(
        modelMock,
        JOB_ID,
        {
          status: Status.Success,
        },
      );
    });

    // A failed run means the microservice never came into existence.
    it('removes the microservice on failure', async () => {
      await service.updateStatus(JOB_ID, failureStatusDto);

      expect(microservicesServiceMock.delete).toHaveBeenCalledWith({
        name: 'billing-api',
      });
      expect(microservicesServiceMock.update).not.toHaveBeenCalled();
    });

    it('keeps the microservice on success', async () => {
      await service.updateStatus(JOB_ID, successStatusDto);

      expect(microservicesServiceMock.delete).not.toHaveBeenCalled();
    });

    // The repo urls only exist once the pipeline has created them, so this
    // callback is where the microservice first learns about them.
    it('records the repository urls the pipeline reported', async () => {
      await service.updateStatus(JOB_ID, successStatusDto);

      expect(microservicesServiceMock.update).toHaveBeenCalledWith(
        { name: 'billing-api' },
        {
          sourceRepoUrl: SOURCE_REPO_URL,
          configRepoUrl: CONFIG_REPO_URL,
        },
      );
    });

    // Whether the urls are required on success is enforced by
    // UpdateInitializeJobStatusDto's @ValidateIf, not the service — a request
    // missing them never reaches here.
    it('does not itself validate that the urls are present', async () => {
      await service.updateStatus(JOB_ID, { status: Status.Success });

      expect(microservicesServiceMock.update).toHaveBeenCalledWith(
        { name: 'billing-api' },
        { sourceRepoUrl: undefined, configRepoUrl: undefined },
      );
    });

    // Failure carries no urls, so it must not be held to the same requirement.
    it('does not require the urls on failure', async () => {
      await expect(
        service.updateStatus(JOB_ID, failureStatusDto),
      ).resolves.toMatchObject({ id: JOB_ID });
    });

    // The pipeline only needs to know its status was recorded.
    it('still reports the status when the cleanup finds nothing', async () => {
      microservicesServiceMock.delete.mockRejectedValueOnce(
        new NotFoundException('Microservice not found'),
      );

      await expect(
        service.updateStatus(JOB_ID, failureStatusDto),
      ).resolves.toMatchObject({ id: JOB_ID });
    });

    it('still reports the status when the microservice update fails', async () => {
      microservicesServiceMock.update.mockRejectedValueOnce(
        new NotFoundException('Microservice not found'),
      );

      await expect(
        service.updateStatus(JOB_ID, successStatusDto),
      ).resolves.toMatchObject({ id: JOB_ID });
    });
  });
});
