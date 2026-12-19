# Contributing to forgekeep

Thanks for helping maintainers.

## Before you start

- Search existing issues before opening a new one.
- Remove secrets, private repository details, and personal data from every
  example.
- Keep changes focused. forgekeep intentionally has four commands, no hosted
  service, and no web UI.

## Development

```bash
npm install
npm run build
npm test
```

Tests must not call OpenAI, GitHub, or any other network service. Use fixtures
and fake clients.

## Pull requests

Explain the maintainer problem, the change, and the test evidence. For prompt
or schema changes, show a generic before and after example. For safety
changes, explain what data is sent, stored, printed, or redacted.

By contributing, you agree that your contribution is licensed under the MIT
license.
