import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { z } from "zod";
import {
  escapeXml,
  installUrl,
  packageBadges,
  packagePath,
  publisherPath,
} from "../src/catalog/format.ts";
import { parseCatalog, type RecordData } from "../src/catalog/parse.ts";
import { isIndex } from "../src/catalog/searchIndex.ts";
import type { Package } from "../src/catalog/types.ts";
import { collections } from "../src/discovery.ts";
import { site, sitemapUrls } from "../src/links.ts";

const dir = resolve("../artifacts/web");
function read(path: string) {
  return readFileSync(resolve(dir, path), "utf8");
}
const raw = read("catalog.json");
assert.ok(
  raw === readFileSync("../artifacts/catalog.json", "utf8"),
  "The built catalog does not match its source.",
);
const catalog = parseCatalog(JSON.parse(raw));
const search = read("search.json");
const index: unknown = JSON.parse(search);
assert.ok(isIndex(index), "Invalid search index");
const urls = sitemapUrls(read("sitemap.xml"));
const sitemap = new Set(urls);
assert.equal(sitemap.size, urls.length, "Duplicate sitemap entries");
const ids = catalog.packages.map((p) => p.id);
assert.equal(index.fetchedAt, catalog.fetchedAt);
assert.deepEqual(
  index.packages.map((p) => p.id),
  ids,
);
function readPage(path: string) {
  const page = read(path.slice(1) + "index.html");
  const url = site + path;
  assert.ok(sitemap.delete(url), "Missing or repeated URL: " + url);
  assert.ok(page.includes('rel="canonical" href="' + url + '"'), path);
  assert.equal(page.match(/<h1[ >]/g)?.length, 1, path);
  assert.ok(page.includes('<meta name="description" content="'), path);
  if (path !== "/") assert.doesNotMatch(page, /<astro-island|href="\/search.json"/, path);
  return page;
}
for (const path of ["/", "/about/", "/stats/", "/privacy/"]) readPage(path);
const directory = new Set(
  Array.from(readPage("/packages/").matchAll(/href="([^"]+)"/g), (m) => m[1]),
);
const guides = readPage("/guides/");
for (const guide of readdirSync(resolve(dir, "guides"), { withFileTypes: true })) {
  if (!guide.isDirectory()) continue;
  const path = "/guides/" + guide.name + "/";
  assert.ok(guides.includes('href="' + path + '"'), path);
  readPage(path);
}
for (const { url: path } of collections) {
  const page = readPage(path);
  assert.ok(directory.has(path) && guides.includes('href="' + path + '"'), path);
  assert.ok(page.includes('href="/?') && page.includes('id="letters"'), path);
}
assert.match(read("404.html"), /noindex/);
assert.ok(read("robots.txt").includes(site + "/sitemap.xml"));
for (const id of new Set(catalog.packages.flatMap((pkg) => pkg.owners.map((o) => o.id)))) {
  const path = publisherPath(id);
  assert.ok(readPage(path).includes('href="/packages/'), path);
}

// Preserve Yak's recommendations across all releases. Minor-only fallbacks belong on the detail page.
function checkCompatibility(pkg: Package, releases: RecordData["releases"]) {
  let i = 0;
  for (const release of releases) {
    for (const file of release.files) {
      for (const target of file.targets ?? []) {
        if (target.maxMinor !== undefined) continue;
        const build = pkg.compatibility[i++];
        assert.ok(build, pkg.id);
        assert.partialDeepStrictEqual(build, target, pkg.id);
        assert.equal(!!build.prerelease, release.prerelease, pkg.id);
        assert.equal(build.version, release.version, pkg.id);
        assert.equal(build.releasedAt ?? pkg.releasedAt, Date.parse(release.releasedAt), pkg.id);
        assert.equal(build.targetedOnly, target.targetedOnly, pkg.id);
        assert.equal(!!build.inferred, target.major !== file.rhinoVersion.major, pkg.id);
        assert.deepEqual(build.hosts, file.hosts, pkg.id);
      }
    }
  }
  assert.equal(pkg.compatibility.length, i, pkg.id);
}

const metadata = z.object({ name: z.string(), url: z.string(), description: z.string() });
for (const [i, { id, releases, owners }] of catalog.packages.entries()) {
  const pkg = index.packages[i];
  assert.ok(pkg, id);
  checkCompatibility(pkg, releases);
  const path = packagePath(id);
  const page = readPage(path);
  assert.ok(directory.has(path), path);
  const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title && title.startsWith(id + " – "), path);
  if (pkg.compatibility.some((b) => !b.targetedOnly && b.hosts.includes("grasshopper")))
    assert.match(title, /Grasshopper plugin/, path);
  const json = page.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1];
  assert.ok(json, path);
  const data = metadata.parse(JSON.parse(json));
  assert.equal(data.name, id);
  assert.equal(data.url, site + path);
  assert.ok(data.description.startsWith(id), path);
  const intro = pkg.description
    .slice(0, 32)
    .toLowerCase()
    .replace(/[,;:]$/, "");
  assert.ok(data.description.toLowerCase().includes(intro), path);
  assert.ok(page.includes(installUrl(id)), id);
  for (const owner of owners)
    assert.ok(page.includes('href="' + publisherPath(owner.id) + '"'), id);
  const links = Array.from(
    page
      .slice(page.indexOf('id="downloads"'))
      .matchAll(/href="(https:[^"]+\.yak(?:[?#][^"]*)?)"/gi),
    (m) => m[1],
  );
  const expected = releases
    .flatMap((r) => r.files)
    .flatMap((file) => {
      if (!file.url) return [];
      const url = file.url.replaceAll("&", "&amp;");
      // Every file is in version history, recommended files are linked once more.
      return file.targets ? [url, url] : [url];
    });
  assert.deepEqual(links.sort(), expected.sort(), id);
  for (const badge of packageBadges(pkg)) {
    const file = `badges/${badge.path}.svg`;
    const svg = read(file);
    assert.ok(svg.includes(escapeXml(badge.title) + "</title>"), file);
    assert.ok(svg.includes(">" + escapeXml(badge.value) + "</text>"), file);
    assert.ok(page.includes(`](${site}/${file})](${site}${path})`), file);
  }
}
assert.deepEqual([...sitemap], [], "Unexpected sitemap entries");
const files = readdirSync(dir, { recursive: true, encoding: "utf8" })
  .map((f) => statSync(resolve(dir, f)))
  .filter((f) => f.isFile());
const bytes = files.reduce((sum, f) => sum + f.size, 0);
console.log(
  `Verified ${ids.length} packages, ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB in ${process.uptime().toFixed(1)}s. Search index: ${gzipSync(search).length} bytes gzip.`,
);
assert.ok(
  bytes < 200_000_000 && files.length < 12_000,
  "Static site exceeds the publication budget.",
);
