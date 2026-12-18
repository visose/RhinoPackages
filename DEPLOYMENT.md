# Publishing Rhino Packages

An approved push to `master` runs [GitHub Actions](.github/workflows/deploy.yml). It tests
the image, publishes it to GHCR and updates the Azure job by digest. It does **not** start
a refresh. At the next even UTC hour, the job reads the [live catalog](https://www.rhinopackages.com/catalog.json),
syncs with Yak, builds the site and verifies the catalog after upload.

## Production

- Resource group, Static Web App (Free) and Container Apps job: `rhinopackages`.
  Both domains serve the same site. The canonical host is `www.rhinopackages.com`.
- Job: `rhinopackages-env` in UK South, Consumption, `0 */2 * * *`, `--publish`,
  one replica, 1 vCPU, 2 GiB, one-hour timeout, no retries or persistent storage.
- GitHub: public `ghcr.io/visose/rhinopackages` image, OIDC restricted to `master`,
  Container Apps Jobs Contributor scoped to this job. Repository variables:
  `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` and `AZURE_RESOURCE_GROUP`.
- Job environment: `SWA_CLI_DEPLOYMENT_TOKEN` references the `deploy` secret.
  `GA4_MEASUREMENT_ID` is the **Rhino Packages** web stream ID, not the legacy property.
  Never print the deployment token or store it in the repo.
- Azure Monitor: `rhinopackages-refresh-failed` notifies `rhinopackages-email` when the
  maximum `Executions` with `state = Failed` exceeds zero over five minutes, checked every
  minute. Verify new email receivers. This catches failed runs, not missed schedules.

## Check or retry a refresh

```powershell
$job = @('-g', 'rhinopackages', '-n', 'rhinopackages')
az containerapp job execution list @job --query "[:5].[properties.startTime,properties.status]" -o tsv
Invoke-RestMethod https://www.rhinopackages.com/catalog.json | Select-Object fetchedAt, sourceCount
```

After a failure, check the homepage and catalog before retrying. The job checks for changes
before upload but does not lock the site. Only run `az containerapp job start @job` with
deployment approval, no active execution and at least an hour before the next scheduled run.

To roll back, set `$previousImage` to the last compatible image **by digest** from the
workflow summary. With approval, run `az containerapp job update @job --image $previousImage`.
Check the next execution and confirm `fetchedAt` advances.

## Recover a missing or corrupt catalog

The catalog is also the job’s saved state. Rule out a temporary network or CDN failure.
If a rebuild is necessary, use a clean checkout of a known-good commit with no local
`artifacts/catalog.json`. Set `$measurementId` to the production stream ID.

```powershell
dotnet run --project sync/src -c Release -- artifacts/catalog.json --bootstrap
pnpm --dir web install --frozen-lockfile
$env:GA4_MEASUREMENT_ID = $measurementId
pnpm --dir web build
```

Compare the package IDs with [Yak](https://yak.rhino3d.com/packages) and check the preview.
With recovery approval, confirm the catalog is still broken and no publisher can overlap.
In a private shell with `SWA_CLI_DEPLOYMENT_TOKEN` set, run
`swa deploy ./artifacts/web --env production` using the
[Static Web Apps CLI](https://learn.microsoft.com/azure/static-web-apps/static-web-apps-cli-deploy).
Clear the token, verify the live catalog matches the rebuilt file and check the next refresh.
