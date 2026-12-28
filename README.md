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

An independent directory of Rhino and Grasshopper plugins from McNeel’s Yak registry.
Search by name, publisher or keyword, filter by compatibility and open a package in Rhino.
Each package page lists the best available downloads for Rhino 7, 8 and 9, including older releases.

## Sharing a package

Use **Share** on a package page to send someone the available builds and installation instructions.
Open **Embed README badges** to copy the Markdown for total downloads or the latest stable
version. If there’s no stable release, the version badge shows the latest pre-release.

```md
[![Robots downloads on Rhino Packages](https://www.rhinopackages.com/badges/Robots.svg)](https://www.rhinopackages.com/packages/Robots/)
[![Robots version on Rhino Packages](https://www.rhinopackages.com/badges/version/Robots.svg)](https://www.rhinopackages.com/packages/Robots/)
```

## Development

Use the versions in [global.json](global.json), [web/.nvmrc](web/.nvmrc) and
[web/package.json](web/package.json). From the repository root:

```powershell
dotnet run --project sync/src -- artifacts/catalog.json
Set-Location web
pnpm install --frozen-lockfile
pnpm dev
```

The generator reuses your local catalog or starts from the published copy.
Run the first command again to refresh it. `pnpm dev` serves the local copy.
No Docker, Azure credentials or GitHub sign-in required.

`pnpm build` generates and checks the static site in `artifacts/web/`. Use `pnpm preview`
to serve that build locally.

## How it works

Every two hours a .NET 10 job updates the catalog, inspecting ZIP directory entries to identify
plugin types. Astro generates the pages, badges and search index. Only the interactive gallery
loads React. The site serves static files, including `/catalog.json`, which also preserves
archive inspection results for the next run. Each run updates lifetime downloads and checks
new, changed or stale packages. For unchanged packages, weekly downloads refresh at 00:00,
06:00, 12:00 and 18:00 UTC and publisher details refresh daily.

See [DEPLOYMENT.md](DEPLOYMENT.md) for hosting, configuration and recovery.

## License

[MIT](LICENSE)
