# Catalog Synchronization Guidelines

## Scope

- This file applies to everything under `sync/` and extends the root `AGENTS.md`.

## Architecture

- Keep ingestion, normalization, reconciliation, and serialization in `RhinoPackages.Catalog`.
- Keep the Azure Function and local synchronization executable as thin adapters over the catalog service.
- Prefer framework and SDK defaults. Add an abstraction only for a real boundary or meaningful duplication.
- Give required configuration one canonical source and validate it at startup.

## Reliability

- Fail fast on invalid configuration and programmer invariants. Never hide a bug behind a guessed fallback.
- When one package cannot be inspected, retain its previous good record or omit it if it is new.
- Catch exceptions only for expected recovery, cleanup followed by rethrow, or at a deliberate package or run boundary.
- Propagate cancellation through every I/O operation.
- Keep logs free of credentials and implementation jargon.

## C# Style

- Keep nullable references, implicit usings, current language features, analyzers, and style enforcement enabled.
- Never suppress nullable warnings with the null-forgiving operator; fix the type, construction, validation, or control flow.
- Use records and primary constructors for immutable data carriers; use classes for services, mutable state, exceptions, and framework lifecycle types.
- Use `required` members for mandatory deserialized configuration and validate semantic constraints immediately.
- Use `null` only when absence is genuinely meaningful.
- Materialize sequences that will be counted, indexed, retained, or enumerated repeatedly; expose concrete read-only collections for published data.
- Prefer current C# syntax, target-typed `new`, `var` for obvious non-primitive locals, and explicit primitive types.
- Keep class names aligned with file names and namespaces aligned with folders.
- Project-owned asynchronous methods omit `Async` when no synchronous counterpart exists. Framework-required names remain unchanged.
- Use `cancel` for project-local `CancellationToken` parameters.
- Do not use `sealed` by default.

## Tests and Checks

- Test reconciliation, parsing, and archive failure boundaries; do not test constants, dependency
  injection, timer attributes, or SDK behavior.
- Build first, then test with `--no-build`; do not run build and tests concurrently when they share outputs.
- Run `dotnet format RhinoPackages.slnx --verify-no-changes --no-restore` before handoff.
