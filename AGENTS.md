# Repository Guidelines

## Scope

- This file applies to the whole repository.
- A subtree `AGENTS.md` extends this file and takes precedence for that subtree.
- Keep repository-wide rules here and implementation rules in the owning subtree.

## Repository Map

- `web/` contains the React, Vite, and Tailwind static application.
- `sync/` contains catalog synchronization source and tests.
- `.github/` contains CI and deployment workflows.
- `artifacts/`, `node_modules/`, `bin/`, and `obj/` are generated outputs, not source.

## Change Strategy

- Fail fast.
- Prefer the cleanest coherent change over the smallest diff.
- Delete or simplify awkward code instead of layering on flags, fallbacks, duplication, or speculative abstractions.
- Verify current code and contracts before treating issue or checklist wording as authoritative.
- Keep one canonical representation for each piece of data and derive secondary views.

## Safety

- Never put credentials, tokens, connection strings, or package secrets in source, logs, fixtures, or documentation.
- Do not deploy, rotate credentials, or mutate Azure resources unless the user explicitly requests it.
- Preserve user changes and inspect the working tree before editing.

## Verification

- Run the narrowest useful validation while iterating and the complete relevant checks before handoff.
- Report any skipped or unavailable validation explicitly.
- Use `pnpm` under `web/` and `dotnet` for the synchronization solution.
- Run `git diff --check` before handoff.
