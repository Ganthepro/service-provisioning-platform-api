import { Injectable, Controller, Post, Patch, Body, Get } from '@nestjs/common';
import { BuildJobResponseDto, CreateBuildJobDto } from './dtos';
import { UpdateJobStatusDto } from '../shared/dtos';
import { BuildJobService } from './build-job.service';
import { ObjectId } from 'src/shared/decorators/object-id.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';
import {
  ReadResponses,
  StatusResponses,
  TriggerResponses,
} from '../shared/job-endpoint.decorators';

@Injectable()
@Controller('jobs/build')
@ApiBearerAuth()
export class BuildJobController {
  constructor(private readonly buildJobService: BuildJobService) {}

  @Post()
  @TriggerResponses(BuildJobResponseDto)
  async create(
    @Body() createBuildJobDto: CreateBuildJobDto,
  ): Promise<BuildJobResponseDto> {
    return new BuildJobResponseDto(
      await this.buildJobService.trigger(createBuildJobDto),
    );
  }

  @Patch(':id/status')
  @StatusResponses(BuildJobResponseDto)
  async updateStatus(
    @Body() updateJobStatusDto: UpdateJobStatusDto,
    @ObjectId('id') id: string,
  ): Promise<BuildJobResponseDto> {
    const job = await this.buildJobService.updateStatus(
      id,
      updateJobStatusDto.status,
      updateJobStatusDto.buildNumber,
    );
    return new BuildJobResponseDto(job);
  }

  @Get(':id')
  @ReadResponses(BuildJobResponseDto)
  async findOne(@ObjectId('id') id: string): Promise<BuildJobResponseDto> {
    const job = await this.buildJobService.findOne(id);
    return new BuildJobResponseDto(job);
  }
}
