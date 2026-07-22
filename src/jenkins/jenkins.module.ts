import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { JenkinsService } from "./jenkins.service";
import { JenkinsController } from "./jenkins.controller";
import { ConfigModule } from "@nestjs/config";

@Module({
    imports: [HttpModule, ConfigModule],
    controllers: [JenkinsController],
    providers: [JenkinsService],
    exports: [JenkinsService],
})
export class JenkinsModule {}