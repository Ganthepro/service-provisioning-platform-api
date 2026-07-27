export interface JenkinsJob {
    building: boolean;
    number: number;
    result: "SUCCESS" | "FAILURE" | "ABORTED" | "UNSTABLE" | null;
}