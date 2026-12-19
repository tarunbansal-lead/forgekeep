# Changelog

All notable changes to forgekeep will be documented in this file.

The format is based on Keep a Changelog, and this project follows Semantic
Versioning.

## Unreleased

### Added

- `forgekeep doctor` for Node, config, OpenAI, GitHub, and git checks.
- `forgekeep triage` for open issue classification, priority, duplicate
  suggestions, existing-label suggestions, needs, and reply drafts.
- `forgekeep review` for human-reviewable pull request review drafts.
- `forgekeep release` for suggested version bumps and changelog drafts from
  local git history.
- Local SQLite run history under `~/.forgekeep/forgekeep.db`.
- Secret redaction before model calls.
- Strict JSON schema structured output with local validation and one retry.
- Markdown output files with `--output`.
- Vitest coverage for redaction, git origin parsing, rendering, config,
  SQLite history, and model request behavior.

### Changed

- Nothing yet.

### Fixed

- Nothing yet.

### Breaking

- Nothing yet.
