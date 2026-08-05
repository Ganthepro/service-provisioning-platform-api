import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Error, Model } from 'mongoose';
import { JobDocument } from './job.schema';
import { JenkinsJobParams, JobParams } from '../interfaces';
import { JenkinsService } from 'src/jenkins/jenkins.service';
import { Status } from 'src/shared/enum/status.enum';

/**
 * What a per-type service supplies to create a job. Reference fields arrive as the
 * string ids the DTOs validated with `@IsMongoId`; Mongoose casts them on write.
 */
export type JobInput = Record<string, unknown>;

/**
 * The create -> trigger -> record-build-number -> roll-back sequence, shared by all
 * four job types. Takes the discriminator model as an argument rather than using an
 * abstract base class, so the per-type services stay plain injectables.
 *
 * The model is typed as the base `Model<JobDocument>` because Mongoose's `Model<T>` is
 * invariant — `Model<DeployJobDocument>` is *not* assignable to `Model<JobDocument>`
 * even though the documents are. The generic is therefore on the return type only:
 * callers name the document they expect back, which is what the discriminator model
 * actually produces at runtime.
 */
@Injectable()
export class JobTriggerService {
  constructor(private readonly jenkinsService: JenkinsService) {}

  /**
   * Records the job, fires the matching Jenkins pipeline, and stores the build
   * number it comes back with. The Jenkins job name is the JobType value verbatim.
   * If the trigger fails the record is removed, so a Job document always
   * corresponds to a build that actually reached Jenkins.
   */
  async trigger<TDoc extends JobDocument = JobDocument>(
    model: Model<JobDocument>,
    job: JobInput,
    params: JobParams,
  ): Promise<TDoc> {
    let created = await this.create<TDoc>(model, job);
    try {
      // Typed so the compiler enforces that jobId reaches the pipeline — it is
      // what the callback posts back to PATCH /api/jobs/<type>/:id/status.
      const jenkinsParams: JenkinsJobParams = {
        ...params,
        jobId: String(created.id),
      };
      const buildNumber = await this.jenkinsService.triggerJob(
        created.type,
        jenkinsParams,
      );
      created = await this.update<TDoc>(model, String(created.id), {
        buildNumber,
        status: Status.Running,
      });
    } catch (error) {
      await this.delete(model, String(created.id));
      throw error;
    }
    return created;
  }

  async findOne<TDoc extends JobDocument = JobDocument>(
    model: Model<JobDocument>,
    id: string,
  ): Promise<TDoc> {
    try {
      return (await model
        .findOne({ _id: id })
        .populate({ path: 'service', strictPopulate: false })
        .orFail()) as TDoc;
    } catch (error) {
      if (error instanceof Error.DocumentNotFoundError) {
        throw new NotFoundException('Job not found');
      }
      throw new InternalServerErrorException(String(error));
    }
  }

  async create<TDoc extends JobDocument = JobDocument>(
    model: Model<JobDocument>,
    job: JobInput,
  ): Promise<TDoc> {
    try {
      const created = await model.create(job as Partial<JobDocument>);
      // Only three of the four discriminators have a `service` path.
      return await created.populate({
        path: 'service',
        strictPopulate: false,
      });
    } catch (error) {
      if (error instanceof Error.ValidationError) {
        throw new BadRequestException(error.message);
      }
      throw new InternalServerErrorException(String(error));
    }
  }

  /** Updates by id and returns the new document, populated for the response DTO. */
  async update<TDoc extends JobDocument = JobDocument>(
    model: Model<JobDocument>,
    id: string,
    update: Record<string, unknown>,
  ): Promise<TDoc> {
    try {
      const updated = await model
        .findOneAndUpdate({ _id: id }, update, { new: true })
        .populate({ path: 'service', strictPopulate: false })
        .orFail();
      return updated as TDoc;
    } catch (error) {
      if (error instanceof Error.DocumentNotFoundError) {
        throw new NotFoundException('Job not found');
      }
      throw new InternalServerErrorException(String(error));
    }
  }

  async delete<TDoc extends JobDocument = JobDocument>(
    model: Model<JobDocument>,
    id: string,
  ): Promise<TDoc> {
    try {
      return (await model.findOneAndDelete({ _id: id }).orFail()) as TDoc;
    } catch (error) {
      if (error instanceof Error.DocumentNotFoundError) {
        throw new NotFoundException('Job not found');
      }
      throw new InternalServerErrorException(String(error));
    }
  }
}
