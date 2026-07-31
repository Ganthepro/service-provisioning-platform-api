import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Deployment, DeploymentSchemaFactory } from "./deployments.schema";
import { DeploymentsController } from "./deployments.controller";
import { DeploymentsService } from "./deployments.service";
import { JenkinsModule } from "src/jenkins/jenkins.module";
import { MicroservicesModule } from "src/microservices/microservices.module";

@Module({
    imports: [
        MongooseModule.forFeatureAsync([
            {
                name: Deployment.name,
                useFactory: DeploymentSchemaFactory,
            },
        ]),
        JenkinsModule,
        MicroservicesModule,
    ],
    controllers: [DeploymentsController],
    providers: [DeploymentsService],
    exports: [DeploymentsService],
})
export class DeploymentsModule { }
