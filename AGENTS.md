# Rhino Packages

- `/catalog.json` is also the updater’s saved state. Coordinate contract changes across `sync/` and `web/`; don’t add legacy formats or another store.
- For cleanup, trace each workflow end to end. Question whether projects, dependencies, settings, infrastructure, data fields, tests and code need to exist before refactoring them. Prefer removal when the trade-off is negligible.
- Keep build outputs and caches under `/artifacts/`. Astro generates project types in `web/.astro/`.
- Pushing to `master` publishes the job image and, when `AZURE_RESOURCE_GROUP` is set, updates the production job and may start a refresh immediately. Get explicit approval before pushing, deploying, changing Azure resources, or rotating credentials. Keep secrets out of code, logs, and docs.
- Run the affected project’s checks and `git diff --check`. Report skipped checks.
