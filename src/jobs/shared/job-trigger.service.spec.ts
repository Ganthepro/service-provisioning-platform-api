import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Error as MongooseError, Model } from 'mongoose';
import { JobTriggerService } from './job-trigger.service';
import { JobDocument } from './job.schema';
import { JobType } from '../enums/job-type.enum';
import { JenkinsService } from 'src/jenkins/jenkins.service';
import { Status } from 'src/shared/enum/status.enum';

const JOB_ID = '507f1f77bcf86cd799439013';

const mockJob = {
  id: JOB_ID,
  type: JobType.Destroy,
  status: Status.Pending,
  serviceName: 'billing-api',
};

// `findOneAndUpdate` chains through `.populate('service')` before `.orFail()`.
const createPopulatedQueryMock = (orFail: jest.Mock) => {
  const query: Record<string, unknown> = { orFail };
  query.populate = jest.fn().mockReturnValue(query);
  return query;
};

const documentNotFound = () =>
  new MongooseError.DocumentNotFoundError('filter');

describe('JobTriggerService', () => {
  let service: JobTriggerService;

  const modelMock = {
    create: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findOneAndDelete: jest.fn(),
  };

  const jenkinsServiceMock = {
    triggerJob: jest.fn(),
  };

  /** The model argument is generic; the mock stands in for any discriminator. */
  const model = () => modelMock as unknown as Model<JobDocument>;

  beforeEach(async () => {
    jest.clearAllMocks();

    // The created document echoes the input back, because `trigger` reads `type`
    // off it to pick the Jenkins job name.
    modelMock.create.mockImplementation((job: Record<string, unknown>) => {
      const created = { ...mockJob, ...job };
      return Promise.resolve({
        ...created,
        populate: jest.fn().mockResolvedValue(created),
      });
    });
    modelMock.findOneAndUpdate.mockReturnValue(
      createPopulatedQueryMock(
        jest.fn().mockResolvedValue({ ...mockJob, buildNumber: 42 }),
      ),
    );
    modelMock.findOneAndDelete.mockReturnValue({
      orFail: jest.fn().mockResolvedValue(mockJob),
    });
    jenkinsServiceMock.triggerJob.mockResolvedValue(42);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobTriggerService,
        { provide: JenkinsService, useValue: jenkinsServiceMock },
      ],
    }).compile();

    service = module.get<JobTriggerService>(JobTriggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('trigger', () => {
    const job = { type: JobType.Destroy, serviceName: 'billing-api' };
    const params = { serviceName: 'billing-api' };

    it('creates the record before calling Jenkins', async () => {
      await service.trigger(model(), job, params);

      expect(modelMock.create).toHaveBeenCalledWith(job);
    });

    // The Jenkins job name is the JobType value verbatim, no '-ms' suffix.
    it('uses the created document type as the Jenkins job name', async () => {
      await service.trigger(model(), job, params);

      expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith(
        'destroy',
        expect.anything(),
      );
    });

    it('merges the new job id into the pipeline parameters', async () => {
      await service.trigger(model(), job, params);

      expect(jenkinsServiceMock.triggerJob).toHaveBeenCalledWith('destroy', {
        serviceName: 'billing-api',
        jobId: JOB_ID,
      });
    });

    it('stores the build number and marks the job running', async () => {
      await service.trigger(model(), job, params);

      expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: JOB_ID },
        { buildNumber: 42, status: Status.Running },
        { new: true },
      );
    });

    // A Job document must always correspond to a build that reached Jenkins.
    it('deletes the record and rethrows when the trigger fails', async () => {
      const error = new Error('jenkins down');
      jenkinsServiceMock.triggerJob.mockRejectedValueOnce(error);

      await expect(service.trigger(model(), job, params)).rejects.toBe(error);
      expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: JOB_ID });
    });

    it('deletes the record when storing the build number fails', async () => {
      modelMock.findOneAndUpdate.mockReturnValue(
        createPopulatedQueryMock(
          jest.fn().mockRejectedValue(documentNotFound()),
        ),
      );

      await expect(
        service.trigger(model(), job, params),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(modelMock.findOneAndDelete).toHaveBeenCalledWith({ _id: JOB_ID });
    });
  });

  describe('findOne', () => {
    it('returns the matching document', async () => {
      modelMock.findOne.mockReturnValue(
        createPopulatedQueryMock(jest.fn().mockResolvedValue(mockJob)),
      );

      const result = await service.findOne(model(), JOB_ID);

      expect(modelMock.findOne).toHaveBeenCalledWith({ _id: JOB_ID });
      expect(result).toEqual(mockJob);
    });

    // `model` here stands for whichever discriminator injected it — Mongoose
    // discriminator models merge their own `type` into every query, so this
    // resolves to `{ _id, type: <that discriminator's value> }` at runtime,
    // isolating one job type's reads from another's ids even on the same id.
    it('throws NotFoundException when no document matches', async () => {
      modelMock.findOne.mockReturnValue(
        createPopulatedQueryMock(
          jest.fn().mockRejectedValue(documentNotFound()),
        ),
      );

      await expect(service.findOne(model(), JOB_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws InternalServerErrorException on an unexpected error', async () => {
      modelMock.findOne.mockReturnValue(
        createPopulatedQueryMock(
          jest.fn().mockRejectedValue(new Error('boom')),
        ),
      );

      await expect(service.findOne(model(), JOB_ID)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  describe('create', () => {
    it('throws BadRequestException on a validation error', async () => {
      modelMock.create.mockRejectedValue(new MongooseError.ValidationError());

      await expect(
        service.create(model(), { type: JobType.Destroy }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws InternalServerErrorException on an unexpected error', async () => {
      modelMock.create.mockRejectedValue(new Error('boom'));

      await expect(
        service.create(model(), { type: JobType.Destroy }),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });

  describe('update', () => {
    it('returns the updated document', async () => {
      const result = await service.update(model(), JOB_ID, {
        status: Status.Success,
      });

      expect(modelMock.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: JOB_ID },
        { status: Status.Success },
        { new: true },
      );
      expect(result).toMatchObject({ buildNumber: 42 });
    });

    it('throws NotFoundException when no document matches', async () => {
      modelMock.findOneAndUpdate.mockReturnValue(
        createPopulatedQueryMock(
          jest.fn().mockRejectedValue(documentNotFound()),
        ),
      );

      await expect(
        service.update(model(), JOB_ID, { status: Status.Failure }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws InternalServerErrorException on an unexpected error', async () => {
      modelMock.findOneAndUpdate.mockReturnValue(
        createPopulatedQueryMock(
          jest.fn().mockRejectedValue(new Error('boom')),
        ),
      );

      await expect(
        service.update(model(), JOB_ID, { status: Status.Failure }),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });

  describe('delete', () => {
    it('throws NotFoundException when no document matches', async () => {
      modelMock.findOneAndDelete.mockReturnValue({
        orFail: jest.fn().mockRejectedValue(documentNotFound()),
      });

      await expect(service.delete(model(), JOB_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
