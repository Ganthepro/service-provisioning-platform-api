import { Injectable, Controller, Post, HttpStatus, HttpCode, Body } from "@nestjs/common";
import { ApiResponse } from "@nestjs/swagger";
import { ErrorResponseDto } from "src/shared/dtos/error-response.dto";
import { TriggerJobDto } from "./dtos";
import { JenkinsService } from "./jenkins.service";

@Injectable()
@Controller("jenkins")
export class JenkinsController {
    constructor(
        private readonly jenkinsService: JenkinsService,
    ) { }

    @Post("trigger")
    @ApiResponse({
        status: HttpStatus.ACCEPTED,
        description: 'Jenkins job triggered successfully',
    })
    @ApiResponse({
        status: HttpStatus.BAD_REQUEST,
        description: 'Invalid request body',
        type: ErrorResponseDto,
    })
    @ApiResponse({
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        description: 'Failed to trigger Jenkins job',
        type: ErrorResponseDto,
    })
    @HttpCode(HttpStatus.ACCEPTED)
    async trigger(
        @Body() triggerJobDto: TriggerJobDto,
    ): Promise<number> {
        return await this.jenkinsService.triggerJob(
            triggerJobDto.jobName,
            triggerJobDto.parameters ?? {},
        );
    }
}
