/** Annotation Grafana uses to nest a folder under a parent folder. */
export const PARENT_FOLDER_ANNOTATION = 'grafana.app/folder';

/** Request body for the Kubernetes-shaped folder API; `metadata.name` becomes the folder uid. */
export interface GrafanaFolderResource {
    metadata: {
        name: string;
        /** Set `grafana.app/folder` to the parent's uid to create a child folder. */
        annotations?: Record<string, string>;
    };
    spec: {
        title: string;
    };
}

export interface GrafanaFolderResponse {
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
    };
}
