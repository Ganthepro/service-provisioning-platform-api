export interface GrafanaDashboardResponse {
    apiVersion: string;
    kind: string;
    metadata: {
        name: string;
        namespace: string;
        uid: string;
        resourceVersion: string;
        creationTimestamp: string;
        annotations?: Record<string, string>;
    };
    spec: {
        title: string;
        [key: string]: unknown;
    };
}
