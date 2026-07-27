export interface JenkinsQueueItem {
    cancelled?: boolean;
    why: string | null;
    /** Only present once an executor has picked the item up and the build has a number. */
    executable?: {
        number: number;
    };
}
