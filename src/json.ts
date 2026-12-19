export function parseJsonUnknown(text: string): unknown {
  const value: unknown = JSON.parse(text);
  return value;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requireString(
  record: Record<string, unknown>,
  field: string,
): string {
  const value = record[field];
  if (typeof value !== "string") {
    throw new Error(`Field "${field}" must be a string.`);
  }
  return value;
}

export function requireStringArray(
  record: Record<string, unknown>,
  field: string,
): string[] {
  const value = record[field];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`Field "${field}" must be an array of strings.`);
  }
  return value as string[];
}

export function requireEnum<T extends string>(
  record: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
): T {
  const value = record[field];
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`Field "${field}" must be one of: ${allowed.join(", ")}.`);
  }
  return value as T;
}
