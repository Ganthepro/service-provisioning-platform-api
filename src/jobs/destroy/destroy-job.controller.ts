import { Injectable, Controller, Post, Patch, Body, Get } from '@nestjs/common';
import { CreateDestroyJobDto, DestroyJobResponseDto } from './dtos';
import { UpdateJobStatusDto } from '../shared/dtos';
import { DestroyJobService } from './destroy-job.service';
import { ObjectId } from 'src/shared/decorators/object-id.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';
import {
  ReadResponses,
  StatusResponses,
  TriggerResponses,
} from '../shared/job-endpoint.decorators';

@Injectable()
@Controller('jobs/destroy')
@ApiBearerAuth()
export class DestroyJobController {
  constructor(private readonly destroyJobService: DestroyJobService) {}

  @Post()
  @TriggerResponses(DestroyJobResponseDto)
  async create(
    @Body() createDestroyJobDto: CreateDestroyJobDto,
  ): Promise<DestroyJobResponseDto> {
    return new DestroyJobResponseDto(
      await this.destroyJobService.trigger(createDestroyJobDto),
    );
  }

  @Patch(':id/status')
  @StatusResponses(DestroyJobResponseDto)
  async updateStatus(
    @Body() updateJobStatusDto: UpdateJobStatusDto,
    @ObjectId('id') id: string,
  ): Promise<DestroyJobResponseDto> {
    const job = await this.destroyJobService.updateStatus(
      id,
      updateJobStatusDto.status,
      updateJobStatusDto.buildNumber,
    );
    return new DestroyJobResponseDto(job);
  }

  @Get(':id')
  @ReadResponses(DestroyJobResponseDto)
  async findOne(@ObjectId('id') id: string): Promise<DestroyJobResponseDto> {
    const job = await this.destroyJobService.findOne(id);
    return new DestroyJobResponseDto(job);
  }
}
