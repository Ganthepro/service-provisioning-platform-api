import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Job, JobSchemaFactory } from "./job.schema";
import { JobController } from "./job.controller";
import { JobService } from "./job.service";
import { JenkinsModule } from "src/jenkins/jenkins.module";
import { MicroservicesModule } from "src/microservices/microservices.module";
import { TemplatesModule } from "src/templates/templates.module";

@Module({
    imports: [
        MongooseModule.forFeatureAsync([
            {
                name: Job.name,
                useFactory: JobSchemaFactory,
            },
        ]),
        JenkinsModule,
        MicroservicesModule,
        TemplatesModule,
    ],
    controllers: [JobController],
    providers: [JobService],
    exports: [JobService],
})
export class JobModule { }
