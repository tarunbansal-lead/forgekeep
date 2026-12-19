export interface RepoRef {
  owner: string;
  name: string;
  slug: string;
}

export interface IssueSummary {
  number: number;
  title: string;
  body: string;
  labels: string[];
  url: string;
  updatedAt: string;
}

export interface PullSummary {
  number: number;
  title: string;
  body: string;
  url: string;
  author: string;
  baseRef: string;
  headRef: string;
  changedFiles: number;
  additions: number;
  deletions: number;
}

export interface PullFileSummary {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
}

export type IssueKind = "bug" | "feature" | "question" | "meta";
export type IssuePriority = "p0" | "p1" | "p2" | "p3";

export interface TriageResult {
  kind: IssueKind;
  priority: IssuePriority;
  needs: string[];
  duplicateOf: number | null;
  labels: string[];
  reply: string;
}

export interface TriageItem {
  issue: IssueSummary;
  result: TriageResult;
}

export type ReviewRisk = "low" | "medium" | "high";
export type FindingSeverity = "blocker" | "should" | "nit";

export interface ReviewFinding {
  severity: FindingSeverity;
  file: string;
  title: string;
  detail: string;
}

export interface ReviewResult {
  summary: string;
  risk: ReviewRisk;
  findings: ReviewFinding[];
  tests: string;
  apiBreak: string | null;
  security: string[];
}

export type VersionBump = "patch" | "minor" | "major";

export interface ReleaseResult {
  bump: VersionBump;
  why: string;
  changelog: string;
}

export interface DoctorCheck {
  label: string;
  status: "ok" | "warn" | "fail";
  detail: string;
  required: boolean;
}
