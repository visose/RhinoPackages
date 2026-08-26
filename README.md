<h1 align="center">Rhino Packages</h1>

<p align="center">
  <strong><a href="https://www.rhinopackages.com/">https://www.rhinopackages.com/</a></strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/visose/rhinopackages?style=flat-square"></a>
  <a href="https://github.com/visose/rhinopackages"><img alt="Repository stars" src="https://img.shields.io/github/stars/visose/rhinopackages?style=flat-square"></a>
  <a href="https://github.com/visose/rhinopackages/discussions"><img alt="Discussions" src="https://img.shields.io/github/discussions/visose/rhinopackages?style=flat-square"></a>
  <a href="https://github.com/sponsors/visose"><img alt="Sponsor through GitHub" src="https://img.shields.io/badge/sponsor-GitHub-gray?style=flat-square&logo=githubsponsors"></a>
  <a href="https://visose.com/paypal"><img alt="Donate through PayPal" src="https://img.shields.io/badge/donate-PayPal-0070ba?style=flat-square&logo=paypal"></a>
</p>

Rhino Packages is a read-only, searchable catalog of packages published to the official Rhino Yak
registry. It presents package metadata and compatibility information that can be difficult to
inspect through Rhino's `_PackageManager` command.

## Features

- Search package names, authors, descriptions, and keywords.
- Filter by publisher, platform, Rhino version, and Rhino or Grasshopper package type.
- Sort by downloads or most recent update.
- View catalog and package-type statistics.
- Share filtered URLs and install packages through `rhino://` links.

## Architecture

The website is a static React, Vite, TypeScript, and Tailwind application. A .NET 10 Azure Function
refreshes it from Yak every six hours by writing the public
[`catalog-2.json`](https://rhinopackages.blob.core.windows.net/packages/catalog-2.json) Blob. The
local synchronization executable runs the same catalog code without writing to Azure.

## Development

Use the Node.js, pnpm, and .NET versions specified by `web/.nvmrc`, `web/package.json`, and
`global.json`.

For a complete local run, use the VS Code task `dev: refresh catalog and run web`. It refreshes the
ignored local catalog and starts Vite against it. The first run can take much longer because every
package must be inspected; later runs reuse the local catalog.

To run only the web application:

```powershell
Set-Location web
pnpm install --frozen-lockfile
pnpm dev
```

Set `VITE_CATALOG_URL` in `web/.env.local` to use another catalog endpoint.

## Deployment

Production configuration and the initial replacement of the old site are documented in
[DEPLOYMENT.md](DEPLOYMENT.md).

## License

[MIT](LICENSE)
