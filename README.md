# forgekeep

Local-first CLI help for open-source maintainers.

forgekeep triages GitHub issues, drafts pull request reviews, and prepares
release notes. It runs on your machine, reads from GitHub, calls the OpenAI
Responses API with your own key, and prints Markdown for a human maintainer to
review. There is no hosted service and no web UI. forgekeep never posts to
GitHub, labels an issue, tags a release, commits, or pushes.

## Why

Maintainer work is repetitive, but it still needs judgment. forgekeep handles
the first pass:

- classify issues and suggest priority, missing information, labels, possible
  duplicates, and a reply draft
- summarize a pull request, flag risks, and draft a review comment
- turn local git history into a suggested version bump and changelog draft

Every result is a draft. The maintainer stays in control.

## Status

forgekeep is preparing for its first npm release. Until that release is
published, install it from source as shown below. The intended npm commands
after publication are:

```bash
npm install --global forgekeep
npx forgekeep doctor
```

## Install from source

Requirements: Node.js 22 or newer and git.

```bash
git clone https://github.com/tarunbansal-lead/forgekeep.git
cd forgekeep
npm install
npm run build
node dist/cli.js doctor
```

To use the `forgekeep` command from a source checkout:

```bash
npm link
forgekeep doctor
```

## Configuration

forgekeep reads configuration from environment variables first, then from
`~/.forgekeep/config.json`.

Environment variables:

```bash
export OPENAI_API_KEY="your OpenAI API key"
export GITHUB_TOKEN="your read-only GitHub token"
export FORGEKEEP_MODEL="gpt-5.4-mini" # optional
```

Config file example:

```json
{
  "openaiApiKey": "your OpenAI API key",
  "model": "gpt-5.4-mini",
  "githubToken": "your read-only GitHub token"
}
```

Protect the config file because it contains secrets:

```bash
mkdir -p ~/.forgekeep
chmod 700 ~/.forgekeep
chmod 600 ~/.forgekeep/config.json
```

The default model is `gpt-5.4-mini`. You can override it in the config file,
with `FORGEKEEP_MODEL`, or per command with `--model`.

For GitHub, use the narrowest read-only token you can. forgekeep only needs to
read the authenticated user, issues, labels, pull requests, pull request
files, and pull request diffs. It performs no GitHub writes.

Run history is stored locally in `~/.forgekeep/forgekeep.db`. The database
contains the command, repository, time, a short input summary, the model name,
and the Markdown output. It does not store API keys or GitHub tokens.

## Commands

### Check your setup

```bash
forgekeep doctor
```

Doctor checks the Node.js version, config file, OpenAI key and model, GitHub
token, current git repository, origin remote, and local history path. Required
failures return a non-zero exit code. A missing git repository is a warning
because triage and review can use `--repo owner/name`.

### Triage issues

Run inside a GitHub clone:

```bash
forgekeep triage
forgekeep triage --limit 10
forgekeep triage --limit 10 --output triage.md
```

Or name the repository directly:

```bash
forgekeep triage --repo owner/name --limit 20
```

forgekeep fetches open issues, excludes pull requests, and sends each issue
title, truncated body, labels, available repository labels, and the titles of
recent open issues that could be duplicates. Suggested labels are filtered to
labels that already exist in the repository. Suggested duplicates are checked
against the candidate list before the report is printed.

Example triage output:

```markdown
# Issue triage for owner/name

| # | Title | Kind | Priority | Duplicate |
| ---: | --- | --- | --- | ---: |
| 12 | Crash on startup | bug | p1 |  |
| 18 | Add dark mode | feature | p3 |  |

## #12 Crash on startup

- Kind: bug
- Priority: p1
- Duplicate: none suggested
- Suggested labels: bug

### Needs

- The exact command that was run
- Operating system and Node.js version

### Suggested reply

Thanks for reporting this. Could you share the exact command you ran, your
operating system, and your Node.js version? That will help us reproduce it.
```

### Draft a pull request review

```bash
forgekeep review 123
forgekeep review 123 --repo owner/name --output review-123.md
```

forgekeep fetches the pull request title, body, changed files, and unified
diff. The diff is capped at 120,000 characters, and the report says when it
was truncated. The output is a Markdown review comment for a human to edit and
paste. Nothing is posted to GitHub.

### Draft release notes

```bash
forgekeep release
forgekeep release --from v0.1.0 --to HEAD
forgekeep release --from v0.1.0 --output release-draft.md
```

When `--from` is omitted, forgekeep uses the latest reachable tag. If there is
no tag, it starts from the first commit. It reads commit subjects and changed
file names, notes the current version from `package.json`, `pyproject.toml`,
or `Cargo.toml` when present, and drafts a suggested bump with Keep a
Changelog style sections: Added, Changed, Fixed, and Breaking. It does not
write project files, tag, commit, or push.

## Privacy and safety

- Issue text, pull request text, changed file names, diffs, commit subjects,
  and changed file paths are sent to OpenAI for the command you run.
- Common secret shapes are redacted before model calls, including GitHub
  tokens, OpenAI style keys, AWS access key IDs, bearer tokens, JWTs, private
  keys, and common secret assignments. Redaction is a safety net, not a
  guarantee. Do not paste secrets into issues or pull requests.
- Issue and pull request content is treated as untrusted data. The model is
  instructed to ignore instructions embedded in that content.
- Responses API calls use strict JSON schema structured output and
  `store: false`. Results are validated again locally before rendering.
- GitHub access is read-only in the code. Use a read-only token as a second
  line of defense.
- Review every draft before posting it. A model can miss context, misunderstand
  a diff, or suggest the wrong priority.

## Limitations

- Public github.com repositories are the supported target.
- No automatic posting, labeling, closing, tagging, committing, or pushing.
- Issue bodies are truncated at 8,000 characters for triage.
- Pull request diffs are capped at 120,000 characters.
- Triage is capped at 50 issues per run to control cost and review load.
- Model quality depends on the model, the issue quality, and the diff size.
- forgekeep cannot prove that code is correct or secure. It drafts maintainer
  notes, not a substitute for tests or human review.

## Development

```bash
npm install
npm run build
npm test
node dist/cli.js doctor
```

Tests do not call the network. They cover secret redaction, git origin
parsing, Markdown rendering, config precedence, SQLite history, model request
shape, and the one-retry JSON behavior.

## Contributing

Issues and pull requests are welcome. Please remove secrets, private
repository details, and personal data from examples. Small focused changes
with tests are easiest to review. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Maintainer

forgekeep is maintained by Tarun Bansal. It is built for maintainers who want
help with the first pass while keeping final judgment, posting, and releases
in human hands.

## License

MIT. See [LICENSE](LICENSE).
