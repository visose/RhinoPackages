export const site = "https://www.rhinopackages.com";

export function sitemapUrls(xml: string) {
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1] ?? "");
}

export const browseLinks = [
  { href: "/packages/", label: "Packages A–Z", icon: "packages" },
  { href: "/guides/", label: "Guides", icon: "book" },
] as const;

export const pluginDevelopmentUrl = "https://visose.com/services/cad-plugin-development";
