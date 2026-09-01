import { HttpService } from "@nestjs/axios";
import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, Logger, NotFoundException, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AxiosError } from "axios";
import { catchError, firstValueFrom } from "rxjs";
import { GLOBAL_CONFIG } from "src/shared/constants/global-config.constant";
import { CreateDashboardOptions, GrafanaDashboardResource, GrafanaDashboardResponse, GrafanaFolderResource, GrafanaFolderResponse, PARENT_FOLDER_ANNOTATION } from "./interfaces";
import fs from 'node:fs/promises';
import path from 'node:path';
import { Environment } from "src/shared/enum/environment.enum";
import { InjectModel } from "@nestjs/mongoose";
import { Grafana, GrafanaDocument } from "./grafana.schema";
import { Model } from "mongoose";

/** The service and environment the dashboard template was exported against; both are swapped per service. */
const TEMPLATE_SERVICE_NAME = 'service-name';
const TEMPLATE_ENVIRONMENT = Environment.Development;

@Injectable()
export class GrafanaService implements OnModuleInit {
    private readonly logger = new Logger(GrafanaService.name);
    private readonly grafanaUrl: string;
    private readonly namespace: string;
    private readonly headers: Record<string, string>;

    constructor(
        @InjectModel(Grafana.name)
        private readonly grafanaModel: Model<GrafanaDocument>,
        private readonly httpService: HttpService,
        private readonly configService: ConfigService,
        
    ) {
        this.grafanaUrl = this.configService.getOrThrow<string>(GLOBAL_CONFIG.GRAFANA_URL).replace(/\/+$/, '');
        this.namespace = this.configService.getOrThrow<string>(GLOBAL_CONFIG.GRAFANA_NAMESPACE);
        this.headers = {
            Authorization: `Bearer ${this.configService.getOrThrow<string>(GLOBAL_CONFIG.GRAFANA_TOKEN)}`,
            'Content-Type': 'application/json',
        };
    }

    async onModuleInit(): Promise<void> {
        for (const environment of Object.values(Environment))
            await this.ensureFolder(environment);
    }

    private async ensureFolder(environment: Environment): Promise<void> {
        const url = `${this.grafanaUrl}/apis/folder.grafana.app/v1/namespaces/${this.namespace}/folders`;
        const payload: GrafanaFolderResource = {
            metadata: { name: environment },
            spec: { title: environment },
        };

        try {
            const folder = await firstValueFrom(
                this.httpService.post<GrafanaFolderResponse>(url, payload, { headers: this.headers })
            )
            await this.grafanaModel.create({ _id: folder.data.metadata.uid, environment });
            this.logger.log(`Created Grafana folder '${environment}'`);
        } catch (error) {
            const response = (error as AxiosError).response;
            if (response?.status === HttpStatus.CONFLICT) return;

            const detail = (response?.data as { message?: string } | undefined)?.message ?? String(error);
            this.logger.error(`Could not create the Grafana folder '${environment}': ${detail}`);
        }
    }

    async createDashboard(options: CreateDashboardOptions): Promise<GrafanaDashboardResponse> {
        const folderUid = await this.getFolderUid(options.environment);
        const dashboard = await this.renderDashboard(options, folderUid);
        /** Take the version from the template so the endpoint can never drift from the body it carries. */
        const url = `${this.grafanaUrl}/apis/${dashboard.apiVersion}/namespaces/${this.namespace}/dashboards`;

        const { data } = await firstValueFrom(
            this.httpService.post<GrafanaDashboardResponse>(url, dashboard, { headers: this.headers }).pipe(
                catchError((error: AxiosError) => {
                    throw this.toHttpException(error, dashboard.spec.title);
                })
            ))

        return data;
    }

    /**
     * Swaps the template's baked-in service and environment for the target ones. The service name
     * appears in ~40 PromQL expressions and the instance variable query, so the substitution runs
     * over the raw JSON text rather than walking the panel tree.
     */
    private async renderDashboard({ serviceName, environment }: CreateDashboardOptions, folderUid: string): Promise<GrafanaDashboardResource> {
        const raw = await fs.readFile(path.join(__dirname, 'dashboards', 'nestjs.json'), 'utf8');
        const rendered = raw
            .replaceAll(TEMPLATE_SERVICE_NAME, `${serviceName}-${environment}`)
            /** Anchored on the label so the environment swap cannot touch unrelated occurrences of 'dev'. */
            .replaceAll(`namespace=\\"${TEMPLATE_ENVIRONMENT}\\"`, `namespace=\\"${environment}\\"`);

        const dashboard = JSON.parse(rendered) as GrafanaDashboardResource;

        /** The exported uid, resourceVersion and generation belong to the dashboard this was captured from. */
        return {
            apiVersion: dashboard.apiVersion,
            kind: dashboard.kind,
            metadata: {
                name: `${environment}-${serviceName}`,
                annotations: { [PARENT_FOLDER_ANNOTATION]: folderUid },
            },
            spec: { ...dashboard.spec, title: serviceName },
        };
    }

    private async getFolderUid(environment: Environment): Promise<Environment> {
        const folder = await this.grafanaModel.findOne({ environment }).exec();
        if (!folder) throw new NotFoundException(`Grafana folder for environment '${environment}' not found`);
        return folder.environment;
    }

    private toHttpException(error: AxiosError, title: string): HttpException {
        const status = error.response?.status;
        const detail = (error.response?.data as { message?: string } | undefined)?.message;

        switch (status) {
            case HttpStatus.BAD_REQUEST:
                return new BadRequestException(detail ?? `Grafana rejected the dashboard '${title}'`);
            case HttpStatus.UNAUTHORIZED:
            case HttpStatus.FORBIDDEN:
                return new ForbiddenException(`Not authorized to create dashboards in Grafana`);
            case HttpStatus.NOT_FOUND:
                return new NotFoundException(detail ?? `Grafana folder not found`);
            /** The App Platform API answers 409 for an existing name; the classic API used 412. */
            case HttpStatus.CONFLICT:
            case HttpStatus.PRECONDITION_FAILED:
                return new ConflictException(detail ?? `Dashboard '${title}' already exists in Grafana`);
            default:
                return new HttpException(`Failed to create Grafana dashboard '${title}'`, status || HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
