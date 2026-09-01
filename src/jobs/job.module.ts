import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Job, JobSchemaFactory } from './shared/job.schema';
import { JobController } from './shared/job.controller';
import { JobService } from './shared/job.service';
import { JobTriggerService } from './shared/job-trigger.service';
import { DeployJob, DeployJobSchema } from './deploy/deploy-job.schema';
import { DeployJobController } from './deploy/deploy-job.controller';
import { DeployJobService } from './deploy/deploy-job.service';
import { BuildJob, BuildJobSchema } from './build/build-job.schema';
import { BuildJobController } from './build/build-job.controller';
import { BuildJobService } from './build/build-job.service';
import {
  InitializeJob,
  InitializeJobSchema,
} from './initialize/initialize-job.schema';
import { InitializeJobController } from './initialize/initialize-job.controller';
import { InitializeJobService } from './initialize/initialize-job.service';
import { DestroyJob, DestroyJobSchema } from './destroy/destroy-job.schema';
import { DestroyJobController } from './destroy/destroy-job.controller';
import { DestroyJobService } from './destroy/destroy-job.service';
import { JobType } from './enums/job-type.enum';
import { JenkinsModule } from 'src/jenkins/jenkins.module';
import { MicroservicesModule } from 'src/microservices/microservices.module';
import { TemplatesModule } from 'src/templates/templates.module';
import { GrafanaModule } from 'src/grafana/grafana.module';

@Module({
  imports: [
    MongooseModule.forFeatureAsync([
      {
        name: Job.name,
        useFactory: JobSchemaFactory,
        // `value` is what lands in the `type` field (the base schema's
        // discriminatorKey), so it stays the JobType the rest of the code uses
        // while the model keeps its own name for @InjectModel.
        discriminators: [
          {
            name: DeployJob.name,
            schema: DeployJobSchema,
            value: JobType.Deploy,
          },
          { name: BuildJob.name, schema: BuildJobSchema, value: JobType.Build },
          {
            name: InitializeJob.name,
            schema: InitializeJobSchema,
            value: JobType.Initialize,
          },
          {
            name: DestroyJob.name,
            schema: DestroyJobSchema,
            value: JobType.Destroy,
          },
        ],
      },
    ]),
    JenkinsModule,
    MicroservicesModule,
    TemplatesModule,
    GrafanaModule
  ],
  // The per-type controllers are registered first so their literal paths win over
  // JobController's `@Get(':id')`, which would otherwise swallow /jobs/deploy.
  controllers: [
    DeployJobController,
    BuildJobController,
    InitializeJobController,
    DestroyJobController,
    JobController,
  ],
  providers: [
    JobTriggerService,
    JobService,
    DeployJobService,
    BuildJobService,
    InitializeJobService,
    DestroyJobService,
  ],
  exports: [JobService],
})
export class JobModule {}
