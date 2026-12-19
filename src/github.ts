import { Octokit } from "octokit";

import type {
  IssueSummary,
  PullFileSummary,
  PullSummary,
  RepoRef,
} from "./types.js";

function labelNames(
  labels: Array<string | { name?: string | null }> | undefined,
): string[] {
  if (!labels) {
    return [];
  }
  return labels
    .map((label) => (typeof label === "string" ? label : label.name ?? ""))
    .filter(Boolean);
}

export class GitHubClient {
  private readonly octokit: Octokit;

  public constructor(token: string) {
    this.octokit = new Octokit({
      auth: token,
      userAgent: "forgekeep/0.1.0",
    });
  }

  public async getAuthenticatedUser(): Promise<string> {
    const { data } = await this.octokit.rest.users.getAuthenticated();
    return data.login;
  }

  public async listOpenIssues(
    repo: RepoRef,
    wanted: number,
  ): Promise<IssueSummary[]> {
    const issues: IssueSummary[] = [];
    let page = 1;

    while (issues.length < wanted && page <= 10) {
      const { data } = await this.octokit.rest.issues.listForRepo({
        owner: repo.owner,
        repo: repo.name,
        state: "open",
        sort: "updated",
        direction: "desc",
        per_page: 100,
        page,
      });
      if (data.length === 0) {
        break;
      }
      for (const issue of data) {
        if (issue.pull_request) {
          continue;
        }
        issues.push({
          number: issue.number,
          title: issue.title,
          body: issue.body ?? "",
          labels: labelNames(issue.labels),
          url: issue.html_url,
          updatedAt: issue.updated_at,
        });
        if (issues.length >= wanted) {
          break;
        }
      }
      page += 1;
    }

    return issues;
  }

  public async listLabels(repo: RepoRef): Promise<string[]> {
    const labels: string[] = [];
    let page = 1;
    while (page <= 5) {
      const { data } = await this.octokit.rest.issues.listLabelsForRepo({
        owner: repo.owner,
        repo: repo.name,
        per_page: 100,
        page,
      });
      labels.push(...data.map((label) => label.name));
      if (data.length < 100) {
        break;
      }
      page += 1;
    }
    return labels;
  }

  public async getPull(repo: RepoRef, pullNumber: number): Promise<PullSummary> {
    const { data } = await this.octokit.rest.pulls.get({
      owner: repo.owner,
      repo: repo.name,
      pull_number: pullNumber,
    });
    return {
      number: data.number,
      title: data.title,
      body: data.body ?? "",
      url: data.html_url,
      author: data.user?.login ?? "unknown",
      baseRef: data.base.ref,
      headRef: data.head.ref,
      changedFiles: data.changed_files,
      additions: data.additions,
      deletions: data.deletions,
    };
  }

  public async listPullFiles(
    repo: RepoRef,
    pullNumber: number,
  ): Promise<PullFileSummary[]> {
    const files: PullFileSummary[] = [];
    let page = 1;
    while (page <= 10) {
      const { data } = await this.octokit.rest.pulls.listFiles({
        owner: repo.owner,
        repo: repo.name,
        pull_number: pullNumber,
        per_page: 100,
        page,
      });
      files.push(
        ...data.map((file) => ({
          filename: file.filename,
          status: file.status,
          additions: file.additions,
          deletions: file.deletions,
          changes: file.changes,
        })),
      );
      if (data.length < 100) {
        break;
      }
      page += 1;
    }
    return files;
  }

  public async getPullDiff(repo: RepoRef, pullNumber: number): Promise<string> {
    const response = await this.octokit.request(
      "GET /repos/{owner}/{repo}/pulls/{pull_number}",
      {
        owner: repo.owner,
        repo: repo.name,
        pull_number: pullNumber,
        mediaType: { format: "diff" },
      },
    );
    const data: unknown = response.data;
    return typeof data === "string" ? data : String(data ?? "");
  }
}
