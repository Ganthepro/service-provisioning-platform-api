import {
  Injectable,
  Controller,
  Get,
  Delete,
  HttpStatus,
  HttpCode,
  Query,
} from '@nestjs/common';
import { ApiParam, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JobQueryDto, JobResponseDto, PaginatedJobResponseDto } from './dtos';
import { ErrorResponseDto } from 'src/shared/dtos/error-response.dto';
import { JobService } from './job.service';
import { ObjectId } from 'src/shared/decorators/object-id.decorator';

const ID_PARAM = {
  name: 'id',
  description: 'The unique identifier of the job',
  type: String,
};

/**
 * Read side across every job type. Triggering and status callbacks live on the
 * per-type controllers; this one only lists, fetches and deletes.
 */
@Injectable()
@Controller('jobs')
@ApiBearerAuth()
export class JobController {
  constructor(private readonly jobService: JobService) {}

  @Get()
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List jobs of every type successfully',
    type: PaginatedJobResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid query parameters',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Internal server error',
    type: ErrorResponseDto,
  })
  @HttpCode(HttpStatus.OK)
  async findPaginated(
    @Query() query: JobQueryDto,
  ): Promise<PaginatedJobResponseDto> {
    return this.jobService.findPaginated(query);
  }

  @Get(':id')
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Get job successfully',
    type: JobResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Job not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Internal server error',
    type: ErrorResponseDto,
  })
  @ApiParam(ID_PARAM)
  @HttpCode(HttpStatus.OK)
  async findOne(@ObjectId('id') id: string): Promise<JobResponseDto> {
    const job = await this.jobService.findOne({ _id: id });
    return new JobResponseDto(job);
  }

  @Delete(':id')
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Delete job successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Job not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Internal server error',
    type: ErrorResponseDto,
  })
  @ApiParam(ID_PARAM)
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@ObjectId('id') id: string): Promise<void> {
    await this.jobService.delete({ _id: id });
  }
}
