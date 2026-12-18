import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

const dir = resolve("../artifacts/web");
function read(path) {
  return readFileSync(resolve(dir, path), "utf8");
}
const raw = read("catalog.json");
assert.ok(
  raw === readFileSync("../artifacts/catalog.json", "utf8"),
  "The built catalog does not match its source.",
);
const catalog = JSON.parse(raw);
const search = read("search.json");
const index = JSON.parse(search);
const urls = Array.from(read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
const sitemap = new Set(urls);
assert.equal(sitemap.size, urls.length, "Duplicate sitemap entries");
const base = "https://www.rhinopackages.com";
const ids = catalog.packages.map((p) => p.id);
assert.equal(catalog.schemaVersion, 3);
assert.ok(ids.length > 0);
assert.equal(index.fetchedAt, catalog.fetchedAt);
assert.deepEqual(
  index.packages.map((p) => p.id),
  ids,
);
function readPage(path) {
  const page = read(path.slice(1) + "index.html");
  const url = base + path;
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
for (const slug of ["grasshopper-plugins", "rhino-plugins", "mac", "rhino-9"]) {
  const path = "/" + slug + "/";
  const page = readPage(path);
  assert.ok(directory.has(path) && guides.includes('href="' + path + '"'), path);
  assert.ok(page.includes('href="/?') && page.includes('id="letters"'), path);
}
assert.match(read("404.html"), /noindex/);
assert.ok(read("robots.txt").includes(base + "/sitemap.xml"));
for (const id of new Set(catalog.packages.flatMap((pkg) => pkg.owners.map((o) => o.id)))) {
  const path = "/publishers/" + id + "/";
  assert.ok(readPage(path).includes('href="/packages/'), path);
}
for (const [i, { id, downloads, releases }] of catalog.packages.entries()) {
  // Verify the gallery didn't drop any targets available only in older releases.
  const builds = index.packages[i].compatibility;
  for (const major of [7, 8, 9]) {
    for (const platform of ["windows", "macos"]) {
      const candidates = builds.filter((b) => b.major === major && b.platform === platform);
      for (const targeted of [false, true]) {
        const best = releases.find((r) =>
          r.files.some(
            (f) =>
              (targeted ? f.rhinoVersion.major === major : (f.rhinoVersion.major ?? 0) <= major) &&
              (f.platform === platform || f.platform === "any"),
          ),
        );
        const winners = candidates.filter((b) => (targeted ? !b.inferred : !b.targetedOnly));
        const label = id + " Rhino " + major + " " + platform + (targeted ? " targeted" : "");
        assert.equal(winners.length, best ? 1 : 0, label);
        assert.equal(winners[0]?.version, best?.version, label);
        if (best) {
          const date = winners[0].releasedAt ?? index.packages[i].releasedAt;
          assert.equal(date, Date.parse(best.releasedAt), label);
        }
      }
    }
  }
  const path = "/packages/" + encodeURIComponent(id) + "/";
  const url = base + path;
  const page = readPage(path);
  assert.ok(directory.has(path), path);
  const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title?.startsWith(id + " – "), path);
  if (builds.some((b) => !b.targetedOnly && b.hosts.includes("grasshopper")))
    assert.match(title, /Grasshopper plugin/, path);
  const data = JSON.parse(
    page.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1] ?? "null",
  );
  assert.equal(data?.name, id);
  assert.equal(data?.url, url);
  assert.ok(data.description.includes(id), path);
  assert.ok(page.includes("rhino://package/search?name=" + encodeURIComponent(id)), id);
  for (const owner of catalog.packages[i].owners) {
    assert.ok(page.includes('href="/publishers/' + owner.id + '/"'), id);
  }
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
  assert.ok(
    read("badges/" + id + ".svg").includes(downloads.toLocaleString("en-US") + " downloads"),
    id,
  );
}
assert.deepEqual([...sitemap], [], "Unexpected sitemap entries");
const files = readdirSync(dir, { recursive: true })
  .map((f) => statSync(resolve(dir, f)))
  .filter((f) => f.isFile());
const bytes = files.reduce((sum, f) => sum + f.size, 0);
console.log(
  "Verified " +
    ids.length +
    " packages, " +
    files.length +
    " files, " +
    (bytes / 1e6).toFixed(1) +
    " MB. Search index: " +
    gzipSync(search).length +
    " bytes gzip.",
);
assert.ok(
  bytes < 200_000_000 && files.length < 12_000,
  "Static site exceeds the publication budget.",
);
