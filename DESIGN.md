# forgekeep design notes

## Product boundary

forgekeep is a local maintainer assistant, not an autonomous maintainer. It
reads, drafts, and prints. A human decides whether to post, label, merge, or
release.

The project intentionally excludes a hosted service, web UI, GitHub App,
multi-agent framework, automatic posting, and extra commands. A small surface
is easier to audit, cheaper to run, and safer for a new open-source project.

## Safety decisions

- GitHub code paths are read-only.
- OpenAI calls use strict JSON schema structured output, local validation,
  one retry for invalid output, and `store: false`.
- Issue bodies, pull request bodies, diffs, and commit messages are treated as
  untrusted data. The system prompt tells the model to ignore instructions
  embedded in that data.
- Common secret shapes are redacted before model calls and before error
  printing.
- Suggested triage labels are filtered to labels that already exist.
- Suggested duplicate issue numbers are checked against the candidate list.
- Review findings that name a file outside the changed file list are marked
  as unverified in the draft.
- Triage is capped at 50 issues per run. Issue bodies and diffs have explicit
  character caps.
- Run history stays in a local SQLite file. Input summaries are short and do
  not include secrets.

## Model decision

The default model is `gpt-5.4-mini`. Current GPT-5 family reasoning models can
reject a custom temperature when reasoning is enabled, so forgekeep uses low
reasoning effort, low verbosity, and strict structured output for those
models. For non-reasoning models, it sends temperature `0.2`.

## Release decision

`forgekeep release` defaults to the latest reachable tag, then the first
commit when no tag exists. It reads local git history and version files, but
writes nothing unless the user passes `--output` for the Markdown draft.

## Future work that would need a fresh decision

- Posting reviews or labels to GitHub
- GitHub Enterprise support
- A hosted service or web UI
- More model providers
- Automatic changelog file edits
- Background or scheduled triage

Each of those changes the trust model and should be discussed in an issue
before implementation.
