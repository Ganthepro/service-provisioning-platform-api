/**
 * Parameters posted to Jenkins' buildWithParameters. The index signature is what
 * makes these assignable to `Record<string, string>` for `new URLSearchParams(...)`.
 *
 * None of these carry `jobId`: it is the id of the Job document, which only exists
 * after the record is created, so `JobService.trigger` merges it in. Every pipeline
 * receives it and posts back to PATCH /api/jobs/:id/status.
 */
export interface DeployParams {
    packageName: string;
    packageVersion: string;
    packageDigest: string;
    environment: string;
    [key: string]: string;
}

export interface BuildParams {
    serviceName: string;
    version: string;
    branch: string;
    [key: string]: string;
}

export interface InitializeParams {
    serviceName: string;
    /** The template's name, not its id — this is what the pipeline clones. */
    template: string;
    [key: string]: string;
}

export interface DestroyParams {
    serviceName: string;
    [key: string]: string;
}

export type JobParams =
    | DeployParams
    | BuildParams
    | InitializeParams
    | DestroyParams;
