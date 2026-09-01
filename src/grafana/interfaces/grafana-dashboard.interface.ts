import { Environment } from "src/shared/enum/environment.enum";

export interface CreateDashboardOptions {
    serviceName: string;
    environment: Environment;
    templateName: string;
}

/** Kubernetes-shaped dashboard resource; `spec` is the v2 dashboard model (elements, layout, variables). */
export interface GrafanaDashboardResource {
    apiVersion: string;
    kind: string;
    metadata: {
        name: string;
        /** Set `grafana.app/folder` to the folder uid to file the dashboard under it. */
        annotations?: Record<string, string>;
    };
    spec: {
        title: string;
        [key: string]: unknown;
    };
}
