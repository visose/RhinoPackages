# Deployment

The single GitHub Actions workflow validates pull requests. A push to `master` runs the same checks,
then deploys the Azure Function followed by the static site.

## GitHub configuration

- Variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, and `AZURE_SUBSCRIPTION_ID` identify the
  `github-rhinopackages-deploy` application used for OIDC deployment from `master`.
- `STATIC_SITE_TOKEN` is the Static Web Apps deployment token.

## Azure configuration

Settings not listed here use Azure defaults.

- Storage account: `rhinopackages`, with shared-key access enabled for `AzureWebJobsStorage`.
- Public container: `packages`, with anonymous Blob reads and Blob CORS allowing `GET` from any
  origin.
- Function app: `rhinopackages-sync`, in UK South on Linux Flex Consumption, isolated .NET 10, 2 GB
  instances, maximum two instances, and HTTPS required.
- Function setting: `AzureWebJobsStorage` uses the `rhinopackages` connection string.
- Static Web App custom domains: `rhinopackages.com` and `www.rhinopackages.com`.

The public catalog is
[`catalog-2.json`](https://rhinopackages.blob.core.windows.net/packages/catalog-2.json).
