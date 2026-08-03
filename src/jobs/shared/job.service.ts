import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Error, FilterQuery, Model } from 'mongoose';
import { Job, JobDocument } from './job.schema';
import { JobQueryDto, PaginatedJobResponseDto } from './dtos';
import { PaginationFeatures } from 'src/shared/pagination/pagination-features';

/**
 * Read side across every job type. Injects the base model, so a single query spans
 * all four discriminators in the shared `jobs` collection.
 */
@Injectable()
export class JobService {
  constructor(
    @InjectModel(Job.name)
    private readonly jobModel: Model<JobDocument>,
  ) {}

  async findOne(filter: FilterQuery<JobDocument>): Promise<JobDocument> {
    try {
      return await this.jobModel
        .findOne(filter)
        // Only three of the four discriminators have a `service` path.
        .populate({ path: 'service', strictPopulate: false })
        .orFail();
    } catch (error) {
      if (error instanceof Error.DocumentNotFoundError) {
        throw new NotFoundException('Job not found');
      }
      throw new InternalServerErrorException(String(error));
    }
  }

  async findPaginated(query: JobQueryDto): Promise<PaginatedJobResponseDto> {
    try {
      const features = new PaginationFeatures<JobDocument>(
        this.jobModel.find(),
        query,
      )
        .filter()
        .pagination()
        .sorting()
        .populate({ path: 'service', strictPopulate: false });
      const jobs = await features.mongooseQuery;
      const total = await features.total;
      return new PaginatedJobResponseDto(jobs, total, query.limit, query.page);
    } catch (error) {
      throw new InternalServerErrorException(String(error));
    }
  }

  async delete(filter: FilterQuery<JobDocument>): Promise<JobDocument> {
    try {
      return await this.jobModel.findOneAndDelete(filter).orFail();
    } catch (error) {
      if (error instanceof Error.DocumentNotFoundError) {
        throw new NotFoundException('Job not found');
      }
      throw new InternalServerErrorException(String(error));
    }
  }
}
