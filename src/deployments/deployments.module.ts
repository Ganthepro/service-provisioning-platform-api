import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Deployment, DeploymentSchemaFactory } from "./deployments.schema";
import { DeploymentsController } from "./deployments.controller";
import { DeploymentsService } from "./deployments.service";

@Module({
    imports: [
        MongooseModule.forFeatureAsync([
            {
                name: Deployment.name,
                useFactory: DeploymentSchemaFactory,
            },
        ]),
    ],
    controllers: [DeploymentsController],
    providers: [DeploymentsService],
    exports: [DeploymentsService],
})
export class DeploymentsModule { }
