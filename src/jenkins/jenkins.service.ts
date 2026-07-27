import { HttpService } from "@nestjs/axios";
import { GatewayTimeoutException, HttpException, HttpStatus, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AxiosBasicCredentials, AxiosError, AxiosResponse } from "axios";
import { catchError, firstValueFrom } from "rxjs";
import { GLOBAL_CONFIG } from "src/shared/constants/global-config.constant";
import { JenkinsJob, JenkinsQueueItem } from "./interfaces";
import { Environment } from "src/shared/enum/environment.enum";

/** Jenkins answers buildWithParameters with a Location header pointing at the queue item. */
const QUEUE_ITEM_LOCATION = /\/queue\/item\/(\d+)\/?$/;
/** How long to wait for the queued item to be handed to an executor. */
const BUILD_NUMBER_TIMEOUT_MS = 120_000;
const BUILD_NUMBER_POLL_INTERVAL_MS = 1_000;

@Injectable()
export class JenkinsService {
    private readonly jenkinsUrl: string;
    private readonly auth: AxiosBasicCredentials;

    constructor(
        private readonly httpService: HttpService,
        private readonly configService: ConfigService,
    ) {
        this.jenkinsUrl = this.configService.getOrThrow<string>(GLOBAL_CONFIG.JENKINS_URL);
        this.auth = {
            username: this.configService.getOrThrow<string>(GLOBAL_CONFIG.JENKINS_USER),
            password: this.configService.getOrThrow<string>(GLOBAL_CONFIG.JENKINS_TOKEN),
        };
    }

    async triggerJob(jobName: string, parameters: Record<string, string>): Promise<number> {
        const jobPath = jobName.split('/').map(encodeURIComponent).join('/job/');
        const url = `${this.jenkinsUrl}/job/${jobPath}/buildWithParameters`;

        const response = await firstValueFrom(
            this.httpService.post(url, new URLSearchParams(parameters), { auth: this.auth }).pipe(
                catchError((error: AxiosError) => {
                    if (error.response?.status === HttpStatus.NOT_FOUND)
                        throw new NotFoundException(`Jenkins job '${jobName}' not found`);
                    throw new HttpException(`Failed to trigger Jenkins job '${jobName}'`, error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR);
                }
                )
            ))

        return await this.waitForBuildNumber(this.readQueueId(response.headers['location'], jobName), jobName);
    }

    /** The queue item id is all Jenkins gives us synchronously; the build number comes later. */
    private readQueueId(location: unknown, jobName: string): number {
        const queueId = typeof location === 'string'
            ? QUEUE_ITEM_LOCATION.exec(location)?.[1]
            : undefined;
        if (!queueId)
            throw new InternalServerErrorException(`Jenkins did not queue a build for job '${jobName}'`);
        return Number(queueId);
    }

    /**
     * A queued item has no build number until an executor picks it up — Jenkins holds it
     * for the job's quiet period first, and longer while every executor is busy. Poll the
     * queue item until it reports the `executable` it turned into.
     */
    private async waitForBuildNumber(queueId: number, jobName: string): Promise<number> {
        const url = `${this.jenkinsUrl}/queue/item/${queueId}/api/json?tree=executable[number],cancelled,why`;
        const deadline = Date.now() + BUILD_NUMBER_TIMEOUT_MS;

        while (Date.now() < deadline) {
            const { data } = await firstValueFrom(
                this.httpService.get<JenkinsQueueItem>(url, { auth: this.auth }).pipe(
                    catchError((error: AxiosError) => {
                        throw new HttpException(`Failed to resolve the build number for Jenkins job '${jobName}'`, error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR);
                    }
                    )
                ))

            if (data.cancelled)
                throw new HttpException(`Jenkins job '${jobName}' was cancelled while queued`, HttpStatus.CONFLICT);
            if (data.executable)
                return data.executable.number;

            await new Promise((resolve) => setTimeout(resolve, BUILD_NUMBER_POLL_INTERVAL_MS));
        }

        throw new GatewayTimeoutException(`Timed out waiting for Jenkins to start job '${jobName}'`);
    }

    async getJobDetails(targetEnv: Environment, service: string, buildNumber: number): Promise<AxiosResponse<JenkinsJob>> {
        const jobPath = `${targetEnv}/${service}-cd`.split('/').map(encodeURIComponent).join('/job/');
        const url = `${this.jenkinsUrl}/job/${jobPath}/build/${buildNumber}/api/json?tree=building,number,result`;

        return await firstValueFrom(
            this.httpService.get<JenkinsJob>(url, { auth: this.auth }).pipe(
                catchError((error: AxiosError) => {
                    if (error.response?.status === HttpStatus.NOT_FOUND)
                        throw new NotFoundException(`Jenkins job '${targetEnv}/${service}-cd' not found`);
                    throw new HttpException(`Failed to get Jenkins job details for '${targetEnv}/${service}-cd'`, error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR);
                }
                )
            ))
    }
}
