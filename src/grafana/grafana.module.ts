import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { ConfigModule } from "@nestjs/config";
import { GrafanaService } from "./grafana.service";

@Module({
    imports: [
        HttpModule, 
        ConfigModule,
    ],
    providers: [GrafanaService],
    exports: [GrafanaService],
})
export class GrafanaModule {}
