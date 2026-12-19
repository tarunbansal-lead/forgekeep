import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import { ForgekeepError } from "./errors.js";
import { isRecord, parseJsonUnknown } from "./json.js";
import type { RepoRef } from "./types.js";

const execFileAsync = promisify(execFile);
const OWNER_OR_REPO = /^[A-Za-z0-9_.-]+$/;

export function makeRepoRef(owner: string, name: string): RepoRef {
  const cleanOwner = owner.trim();
  const cleanName = name.trim().replace(/\.git$/i, "");
  if (!OWNER_OR_REPO.test(cleanOwner) || !OWNER_OR_REPO.test(cleanName)) {
    throw new ForgekeepError(
      `Invalid GitHub repository "${owner}/${name}". Use the form owner/name.`,
    );
  }
  return { owner: cleanOwner, name: cleanName, slug: `${cleanOwner}/${cleanName}` };
}

export function parseRepoArg(value: string): RepoRef {
  const parts = value.trim().split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new ForgekeepError(
      `Invalid --repo value "${value}". Use the form owner/name.`,
    );
  }
  return makeRepoRef(parts[0], parts[1]);
}

export function parseGitHubOrigin(remoteUrl: string): RepoRef | null {
  const value = remoteUrl.trim();
  const patterns = [
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/i,
    /^git@github\.com:([^/]+)\/([^/]+?)(?:\.git)?$/i,
    /^ssh:\/\/git@github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/i,
    /^git:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/i,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(value);
    if (match?.[1] && match[2]) {
      try {
        return makeRepoRef(match[1], match[2]);
      } catch {
        return null;
      }
    }
  }
  return null;
}

async function git(args: string[], cwd: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
    return stdout.trim();
  } catch (error) {
    const detail =
      error instanceof Error && "stderr" in error
        ? String((error as { stderr?: unknown }).stderr ?? "").trim()
        : "";
    throw new ForgekeepError(
      detail
        ? `Git command failed: ${detail.split("\n")[0]}`
        : `Git command failed: git ${args.join(" ")}`,
    );
  }
}

async function gitOptional(args: string[], cwd: string): Promise<string | null> {
  try {
    return await git(args, cwd);
  } catch {
    return null;
  }
}

export async function getGitRoot(cwd: string = process.cwd()): Promise<string | null> {
  return gitOptional(["rev-parse", "--show-toplevel"], cwd);
}

export async function getOriginUrl(
  cwd: string = process.cwd(),
): Promise<string | null> {
  return gitOptional(["remote", "get-url", "origin"], cwd);
}

export async function getOriginRepo(
  cwd: string = process.cwd(),
): Promise<RepoRef | null> {
  const origin = await getOriginUrl(cwd);
  return origin ? parseGitHubOrigin(origin) : null;
}

export async function resolveRepo(
  repoArg: string | undefined,
  cwd: string = process.cwd(),
): Promise<RepoRef> {
  if (repoArg) {
    return parseRepoArg(repoArg);
  }
  const repo = await getOriginRepo(cwd);
  if (!repo) {
    throw new ForgekeepError(
      "Could not parse a GitHub owner/name from the origin remote. Run inside a GitHub clone or pass --repo owner/name.",
    );
  }
  return repo;
}

function validateRef(ref: string, label: string): string {
  const value = ref.trim();
  if (!value || value.startsWith("-") || /[\s\u0000-\u001f]/.test(value)) {
    throw new ForgekeepError(`Invalid ${label} git ref "${ref}".`);
  }
  return value;
}

async function resolveCommit(ref: string, cwd: string): Promise<string> {
  const value = validateRef(ref, "release");
  const resolved = await gitOptional(
    ["rev-parse", "--verify", `${value}^{commit}`],
    cwd,
  );
  if (!resolved) {
    throw new ForgekeepError(
      `Git ref "${value}" was not found. Fetch tags or pass a valid --from and --to ref.`,
    );
  }
  return value;
}

export interface ReleaseData {
  fromRef: string;
  toRef: string;
  commits: string[];
  changedFiles: string[];
  versionNotes: string[];
  repo: RepoRef | null;
}

function readVersionNotes(root: string): string[] {
  const notes: string[] = [];

  const packagePath = join(root, "package.json");
  if (existsSync(packagePath)) {
    try {
      const parsed = parseJsonUnknown(readFileSync(packagePath, "utf8"));
      if (isRecord(parsed) && typeof parsed.version === "string") {
        notes.push(`package.json version: ${parsed.version}`);
      }
    } catch {
      notes.push("package.json exists, but its version could not be read.");
    }
  }

  for (const filename of ["pyproject.toml", "Cargo.toml"]) {
    const path = join(root, filename);
    if (!existsSync(path)) {
      continue;
    }
    const text = readFileSync(path, "utf8");
    const match = /^\s*version\s*=\s*["']([^"']+)["']/m.exec(text);
    notes.push(
      match?.[1]
        ? `${filename} version: ${match[1]}`
        : `${filename} exists, but no simple version field was found.`,
    );
  }

  return notes;
}

export async function getReleaseData(
  fromArg: string | undefined,
  toArg: string,
  cwd: string = process.cwd(),
): Promise<ReleaseData> {
  const root = await getGitRoot(cwd);
  if (!root) {
    throw new ForgekeepError(
      "Release notes need a local git repository. Run forgekeep release inside your clone.",
    );
  }

  const toRef = await resolveCommit(toArg, root);
  let fromRef: string;
  if (fromArg) {
    fromRef = await resolveCommit(fromArg, root);
  } else {
    const latestTag = await gitOptional(
      ["describe", "--tags", "--abbrev=0", toRef],
      root,
    );
    if (latestTag) {
      fromRef = latestTag;
    } else {
      const roots = await git(["rev-list", "--max-parents=0", toRef], root);
      const firstRoot = roots.split("\n").filter(Boolean)[0];
      if (!firstRoot) {
        throw new ForgekeepError("Could not find a starting commit for release notes.");
      }
      fromRef = firstRoot;
    }
  }

  const range = `${fromRef}..${toRef}`;
  const log = await gitOptional(
    ["log", "--oneline", "--no-decorate", range],
    root,
  );
  const commits = (log ?? "").split("\n").filter(Boolean).slice(0, 300);
  if (commits.length === 0) {
    throw new ForgekeepError(
      `No commits found in ${range}. Check --from and --to, or make a commit first.`,
    );
  }

  const diff = await gitOptional(["diff", "--name-only", range], root);
  const changedFiles = (diff ?? "").split("\n").filter(Boolean).slice(0, 500);

  return {
    fromRef,
    toRef,
    commits,
    changedFiles,
    versionNotes: readVersionNotes(root),
    repo: await getOriginRepo(root),
  };
}
