import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Microservice, MicroserviceSchemaFactory } from "./microservices.schema";
import { MicroservicesController } from "./microservices.controller";
import { MicroservicesService } from "./microservices.service";
import { JenkinsModule } from "src/jenkins/jenkins.module";

@Module({
    imports: [
        MongooseModule.forFeatureAsync([
            {
                name: Microservice.name,
                useFactory: MicroserviceSchemaFactory,
            },
        ]),
        JenkinsModule
    ],
    controllers: [MicroservicesController],
    providers: [MicroservicesService],
    exports: [MicroservicesService],
})
export class MicroservicesModule { }
