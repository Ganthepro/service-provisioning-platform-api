import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Microservice, MicroserviceSchemaFactory } from "./microservices.schema";
import { MicroservicesController } from "./microservices.controller";
import { MicroservicesService } from "./microservices.service";

@Module({
    imports: [
        MongooseModule.forFeatureAsync([
            {
                name: Microservice.name,
                useFactory: MicroserviceSchemaFactory,
            },
        ]),
    ],
    controllers: [MicroservicesController],
    providers: [MicroservicesService],
    exports: [MicroservicesService],
})
export class MicroservicesModule { }
