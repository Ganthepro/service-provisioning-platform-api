import { Injectable, Controller, Post, Patch, Body, Get } from '@nestjs/common';
import { CreateDeployJobDto, DeployJobResponseDto } from './dtos';
import { UpdateJobStatusDto } from '../shared/dtos';
import { DeployJobService } from './deploy-job.service';
import { ObjectId } from 'src/shared/decorators/object-id.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';
import {
  ReadResponses,
  StatusResponses,
  TriggerResponses,
} from '../shared/job-endpoint.decorators';

@Injectable()
@Controller('jobs/deploy')
@ApiBearerAuth()
export class DeployJobController {
  constructor(private readonly deployJobService: DeployJobService) {}

  @Post()
  @TriggerResponses(DeployJobResponseDto)
  async create(
    @Body() createDeployJobDto: CreateDeployJobDto,
  ): Promise<DeployJobResponseDto> {
    return new DeployJobResponseDto(
      await this.deployJobService.trigger(createDeployJobDto),
    );
  }

  @Patch(':id/status')
  @StatusResponses(DeployJobResponseDto)
  async updateStatus(
    @Body() updateJobStatusDto: UpdateJobStatusDto,
    @ObjectId('id') id: string,
  ): Promise<DeployJobResponseDto> {
    const job = await this.deployJobService.updateStatus(
      id,
      updateJobStatusDto.status,
      updateJobStatusDto.buildNumber,
    );
    return new DeployJobResponseDto(job);
  }

  @Get(':id')
  @ReadResponses(DeployJobResponseDto)
  async findOne(@ObjectId('id') id: string): Promise<DeployJobResponseDto> {
    const job = await this.deployJobService.findOne(id);
    return new DeployJobResponseDto(job);
  }
}
