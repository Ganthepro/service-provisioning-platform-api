import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { ConfigModule } from "@nestjs/config";
import { GrafanaService } from "./grafana.service";
import { MongooseModule } from "@nestjs/mongoose";
import { Grafana, GrafanaSchemaFactory } from "./grafana.schema";

@Module({
    imports: [
        HttpModule, 
        ConfigModule,
        MongooseModule.forFeatureAsync([
            {
                name: Grafana.name,
                useFactory: GrafanaSchemaFactory
            }
        ]),
    ],
    providers: [GrafanaService],
    exports: [GrafanaService],
})
export class GrafanaModule {}
