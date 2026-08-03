/**
 * Parameters each trigger method supplies for its pipeline.
 *
 * These are type aliases rather than interfaces on purpose: TypeScript gives an
 * all-string type alias an implicit index signature, so it is assignable to
 * `Record<string, string>` for `new URLSearchParams(...)` without every member
 * having to declare `[key: string]: string`.
 *
 * None of them carry `jobId` — it is the id of the Job document, which only exists
 * after the record is created. `JobService.trigger` merges it in, and the
 * `JenkinsJobParams` type below is what makes that non-optional.
 */
export type DeployParams = {
    packageName: string;
    packageVersion: string;
    packageDigest: string;
    environment: string;
};

export type BuildParams = {
    serviceName: string;
    packageVersion: string;
    gitBranch: string;
};

export type InitializeParams = {
    serviceName: string;
    /** The template's name, not its id — this is what the pipeline clones. */
    template: string;
};

export type DestroyParams = {
    serviceName: string;
};

export type JobParams =
    | DeployParams
    | BuildParams
    | InitializeParams
    | DestroyParams;

/**
 * What actually reaches Jenkins. Every pipeline receives `jobId` and posts back to
 * PATCH /api/jobs/:id/status with the result, so it is required here.
 */
export type JenkinsJobParams = JobParams & { jobId: string };
