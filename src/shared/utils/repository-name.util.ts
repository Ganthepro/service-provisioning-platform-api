export function repositoryNameFrom(repositoryUrl: string): string {
    return repositoryUrl
        .trim()
        .replace(/\/+$/, '')
        .split('/')
        .pop()!
        .replace(/\.git$/, '');
}