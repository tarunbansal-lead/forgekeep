# Security Policy

forgekeep is a local CLI. It uses your OpenAI API key and GitHub token, reads
GitHub data, sends selected text to OpenAI, and stores Markdown run history in
a local SQLite database.

## Reporting a vulnerability

Please use GitHub private vulnerability reporting when it is enabled for the
repository. Do not include real API keys, GitHub tokens, private repository
content, or personal data in a report.

## Security expectations

- GitHub access in forgekeep is read-only. Use a read-only token.
- forgekeep does not post, label, close, tag, commit, or push.
- Common secret shapes are redacted before model calls, but redaction cannot
  catch every secret format.
- Treat `~/.forgekeep/config.json` and `~/.forgekeep/forgekeep.db` as private
  files.
- Review model drafts before posting them anywhere.
