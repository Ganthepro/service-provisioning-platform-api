import { HttpService } from "@nestjs/axios";
import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AxiosBasicCredentials, AxiosError } from "axios";
import { catchError, firstValueFrom } from "rxjs";
import { GLOBAL_CONFIG } from "src/shared/constants/global-config.constant";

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

    async triggerJob(jobName: string, parameters: Record<string, string>): Promise<void> {
        const jobPath = jobName.split('/').map(encodeURIComponent).join('/job/');
        const url = `${this.jenkinsUrl}/job/${jobPath}/buildWithParameters`;

        await firstValueFrom(
            this.httpService.post(url, new URLSearchParams(parameters), { auth: this.auth }).pipe(
                catchError((error: AxiosError) => {
                    if (error.response?.status === HttpStatus.NOT_FOUND)
                        throw new NotFoundException(`Jenkins job '${jobName}' not found`);
                    throw new HttpException(`Failed to trigger Jenkins job '${jobName}'`, error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR);
                }
                )
            ))
    }
}
