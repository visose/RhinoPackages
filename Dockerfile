FROM mcr.microsoft.com/dotnet/sdk:10.0-noble AS sync
WORKDIR /repo
COPY .editorconfig Directory.Build.props global.json RhinoPackages.slnx ./
COPY sync/ sync/
RUN dotnet build RhinoPackages.slnx -c Release
RUN dotnet test RhinoPackages.slnx -c Release --no-build
RUN dotnet format RhinoPackages.slnx --verify-no-changes --no-restore
RUN dotnet publish sync/src -c Release --no-build

FROM node:24.19.0-bookworm-slim AS site
WORKDIR /repo/web
ENV ASTRO_TELEMETRY_DISABLED=1
COPY .editorconfig ../
COPY web/package.json web/pnpm-lock.yaml web/pnpm-workspace.yaml ./
RUN corepack enable pnpm && pnpm install --frozen-lockfile

COPY web/ ./
RUN pnpm format:check && pnpm lint && pnpm typecheck && pnpm test
RUN CI=true pnpm install --prod --offline --frozen-lockfile

FROM mcr.microsoft.com/dotnet/runtime:10.0-noble
WORKDIR /repo
COPY --from=sync /repo/artifacts/publish/RhinoPackages.Sync/release/ sync/
COPY --from=site /usr/local/bin/node /usr/local/bin/
COPY --from=site --chown=app:app /repo/web/node_modules/ web/node_modules/
COPY --chown=app:app web/package.json web/astro.config.ts web/tsconfig.json web/
COPY --chown=app:app --exclude=test --exclude=**/*.test.ts web/src/ web/src/
COPY --chown=app:app web/public/ web/public/
COPY --chown=app:app web/scripts/run.mjs web/scripts/publish.mjs web/scripts/verify.mjs web/scripts/
ADD --checksum=sha256:38108a93c2f2386114379516cfd798a5498e7390a523e52e5affb566dfe16446 --chmod=755 https://swalocaldeployv2-bndtgugjgqc3dhdx.b01.azurefd.net/downloads/9c31012ec256eea5bd193b0ce58ab25c1d469209/linux/StaticSitesClient /usr/local/bin/StaticSitesClient
RUN mkdir artifacts && chown app:app artifacts web
ENV ASTRO_TELEMETRY_DISABLED=1
USER app
RUN --mount=type=bind,from=sync,source=/repo/artifacts/fixture.json,target=/repo/artifacts/catalog.json \
    dotnet sync/RhinoPackages.Sync.dll --help && StaticSitesClient --version && \
    node web/scripts/run.mjs --check && node -e "require('node:fs').rmSync('artifacts/web', {recursive:true})"
ENTRYPOINT ["node","web/scripts/run.mjs"]
