const REPLACEMENT = "[REDACTED]";

/**
 * Remove common credential shapes before text is sent to a model or printed.
 * This is a safety net, not a guarantee that every secret format is caught.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(
      /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
      REPLACEMENT,
    )
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, REPLACEMENT)
    .replace(/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, REPLACEMENT)
    .replace(/\bsk-(?:proj-)?[A-Za-z0-9_-]{12,}\b/g, REPLACEMENT)
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, REPLACEMENT)
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi, `Bearer ${REPLACEMENT}`)
    .replace(
      /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
      REPLACEMENT,
    )
    .replace(
      /\b(api[_-]?key|access[_-]?token|auth[_-]?token|password|secret)\s*[:=]\s*(?:"[^"]+"|'[^']+'|[^\s,;]+)/gi,
      `$1=${REPLACEMENT}`,
    );
}

export function truncateText(input: string, maxCharacters: number): string {
  if (input.length <= maxCharacters) {
    return input;
  }
  return `${input.slice(0, maxCharacters)}\n\n[Truncated by forgekeep at ${maxCharacters} characters.]`;
}
