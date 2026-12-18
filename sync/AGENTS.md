# Catalog sync

- An invalid index stops publication. If package metadata fails, keep its previous record as stale or omit a new package. If only archive inspection fails, keep the package and mark that distribution’s plugin type unknown. Propagate cancellation.
- Prefer `[]` and target-typed `new` where the type is already clear. Don’t add locals just to enable them. Avoid null-forgiving `!` and defaulting to `sealed`.
- Use `cancel` for cancellation tokens. Omit `Async` on project methods without a synchronous counterpart.

Run from the repository root, in order:

```text
dotnet build RhinoPackages.slnx -c Release
dotnet test RhinoPackages.slnx -c Release --no-build
dotnet format RhinoPackages.slnx --verify-no-changes --no-restore
```
