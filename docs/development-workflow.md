# Development Workflow

This document defines the Git branching, commit, and review rules for the **JIT Student Registration System**.

## Branches

- `main`: Holds stable releases.
- `develop`: Holds reviewed work ready for integration.

Always branch from the latest `develop`:

- Feature work: `feature/<step>-<name>` (for example, `feature/6.2-registration-rules`)
- Bug fixes: `fix/<name>` (for example, `fix/waitlist-capacity-race`)
- Documentation updates: `docs/<name>` (for example, `docs/git-workflow`)

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat: ...` — New feature or step implementation
- `fix: ...` — Bug fix
- `docs: ...` — Documentation changes
- `chore: ...` — Tooling, config, or maintenance
- `refactor: ...` — Code restructuring without behavior change
- `test: ...` — Adding or updating tests

## Pull Requests and Reviews

- Every change goes through a pull request into `develop` (never commit directly to `main` or `develop`).
- Each pull request requires **1 teammate approval** and passing CI checks (`npm ci`, Prisma client generation, `npm run lint`, `npx tsc --noEmit`, `npm run build`).
- **Schema coordination**: Only one person changes `prisma/schema.prisma` at a time to avoid migration conflicts.

## Releases (`develop` -> `main`)

Merge `develop` into `main` after completing:

- **Phase 3** (Login and permissions)
- **Phase 6** (Registration)
- **Phase 8** (Grades)
- **Phase 11** (Stabilization)
