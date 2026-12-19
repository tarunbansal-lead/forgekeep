import { redactSecrets } from "./redact.js";

export class ForgekeepError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ForgekeepError";
  }
}

export function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return redactSecrets(raw).replace(/\s+/g, " ").trim();
}

export function actionableError(error: unknown): string {
  const message = errorMessage(error);
  if (/401|403|unauthorized|forbidden|bad credentials/i.test(message)) {
    return `${message} Check that the relevant token is valid and has read-only access.`;
  }
  if (/404|not found/i.test(message)) {
    return `${message} Check the repository name, issue or pull request number, and token access.`;
  }
  if (/rate limit/i.test(message)) {
    return `${message} Wait for the GitHub rate limit to reset, then try again.`;
  }
  return message;
}
