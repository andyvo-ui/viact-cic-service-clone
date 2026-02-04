# Git Workflow

## Overview

Commits follow [Conventional Commits](https://www.conventionalcommits.org/). Husky runs pre-commit (lint/format) and commit-msg checks.

## Commit Format

```
type(scope): subject

Examples:
feat(device): add smart gate integration
fix(permit): resolve workflow status issue
docs(readme): update API documentation
refactor(services): extract common pagination logic
test(users): add service unit tests
```

**Types:** feat, fix, docs, style, refactor, test, chore

Husky enforces conventional commit format on commit-msg.
