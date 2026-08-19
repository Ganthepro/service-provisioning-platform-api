import { Injectable, Controller, Post, Patch, Body, Get } from '@nestjs/common';
import {
  CreateInitializeJobDto,
  InitializeJobResponseDto,
  UpdateInitializeJobStatusDto,
} from './dtos';
import { InitializeJobService } from './initialize-job.service';
import { ObjectId } from 'src/shared/decorators/object-id.decorator';
import { ApiBearerAuth } from '@nestjs/swagger';
import {
  ReadResponses,
  StatusResponses,
  TriggerResponses,
} from '../shared/job-endpoint.decorators';

@Injectable()
@Controller('jobs/initialize')
@ApiBearerAuth()
export class InitializeJobController {
  constructor(private readonly initializeJobService: InitializeJobService) {}

  @Post()
  @TriggerResponses(InitializeJobResponseDto)
  async create(
    @Body() createInitializeJobDto: CreateInitializeJobDto,
  ): Promise<InitializeJobResponseDto> {
    return new InitializeJobResponseDto(
      await this.initializeJobService.trigger(createInitializeJobDto),
    );
  }

  @Patch(':id/status')
  @StatusResponses(InitializeJobResponseDto)
  async updateStatus(
    @Body() updateInitializeJobStatusDto: UpdateInitializeJobStatusDto,
    @ObjectId('id') id: string,
  ): Promise<InitializeJobResponseDto> {
    const job = await this.initializeJobService.updateStatus(
      id,
      updateInitializeJobStatusDto,
    );
    return new InitializeJobResponseDto(job);
  }

  @Get(':id')
  @ReadResponses(InitializeJobResponseDto)
  async findOne(@ObjectId('id') id: string): Promise<InitializeJobResponseDto> {
    const job = await this.initializeJobService.findOne(id);
    return new InitializeJobResponseDto(job);
  }
}
