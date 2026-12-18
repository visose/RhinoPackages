import type { APIRoute } from "astro";
import { catalog, publishers } from "../data";
import { packagePath, publisherPath } from "../catalog/format";
import { collections } from "../discovery";
import { guides } from "../guides";

export const GET: APIRoute = ({ site }) => {
  function entry(path: string, date?: string) {
    return (
      "<url><loc>" +
      new URL(path, site).href +
      "</loc>" +
      (date ? "<lastmod>" + date.slice(0, 10) + "</lastmod>" : "") +
      "</url>"
    );
  }
  const urls = [
    entry("/"),
    entry("/packages/"),
    entry("/about/"),
    entry("/stats/", catalog.fetchedAt),
    entry("/privacy/"),
    entry("/guides/"),
    ...guides.map(({ url }) => entry(url)),
    ...collections.map(({ url }) => entry(url)),
    ...Array.from(publishers.accounts.keys(), (id) => entry(publisherPath(id))),
    ...catalog.packages.map((pkg) => entry(packagePath(pkg.id), pkg.sourceUpdatedAt)),
  ];
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.join("") +
      "</urlset>",
    { headers: { "Content-Type": "application/xml" } },
  );
};
