import { Module } from "@nestjs/common";
import { Templates, TemplatesSchemaFactory } from "./templates.schema";
import { MongooseModule } from "@nestjs/mongoose";
import { TemplatesController } from "./templates.controller";
import { TemplatesService } from "./templates.service";

@Module({
    imports: [
        MongooseModule.forFeatureAsync([
            {
                name: Templates.name,
                useFactory: TemplatesSchemaFactory,
            },
        ])
    ],
    controllers: [TemplatesController],
    providers: [TemplatesService],
    exports: [TemplatesService],
})
export class TemplatesModule { }