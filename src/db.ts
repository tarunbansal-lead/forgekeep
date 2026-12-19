import { chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

import Database from "better-sqlite3";

export interface RunRecord {
  command: "triage" | "review" | "release";
  repo: string;
  inputSummary: string;
  outputMarkdown: string;
  model: string;
}

export class RunHistory {
  private readonly db: Database.Database;

  public constructor(dbPath: string) {
    mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        command TEXT NOT NULL,
        repo TEXT NOT NULL,
        created_at TEXT NOT NULL,
        input_summary TEXT NOT NULL,
        output_markdown TEXT NOT NULL,
        model TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_runs_created_at ON runs(created_at);
      CREATE INDEX IF NOT EXISTS idx_runs_repo_command ON runs(repo, command);
    `);
    if (process.platform !== "win32") {
      try {
        chmodSync(dbPath, 0o600);
      } catch {
        // Best effort only. The database remains usable if chmod is unavailable.
      }
    }
  }

  public saveRun(record: RunRecord): number {
    const result = this.db
      .prepare(
        `INSERT INTO runs
          (command, repo, created_at, input_summary, output_markdown, model)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.command,
        record.repo,
        new Date().toISOString(),
        record.inputSummary,
        record.outputMarkdown,
        record.model,
      );
    return Number(result.lastInsertRowid);
  }

  public countRuns(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS count FROM runs").get() as {
      count: number;
    };
    return row.count;
  }

  public close(): void {
    this.db.close();
  }
}

export function saveRun(dbPath: string, record: RunRecord): number {
  const history = new RunHistory(dbPath);
  try {
    return history.saveRun(record);
  } finally {
    history.close();
  }
}
