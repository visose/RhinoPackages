import type { CompatibilityFilters } from "./catalog/query";
import type { CompatibilityValue } from "./catalog/compatibility";

const pages = [
  {
    slug: "grasshopper-plugins",
    icon: "grasshopper",
    label: "Grasshopper",
    description:
      "Grasshopper components, sometimes bundled with Rhino commands. Plugin types can vary by release.",
    filters: { hosts: ["grasshopper"] },
  },
  {
    slug: "rhino-plugins",
    icon: "rhino",
    label: "Rhino",
    description:
      "Rhino plugins for modeling, drawing and automation. Some include Grasshopper components.",
    filters: { hosts: ["rhino"] },
  },
  {
    slug: "mac",
    icon: "macos",
    label: "Mac",
    heading: "Plugins for Mac",
    title: "Rhino and Grasshopper plugins for Mac",
    description:
      "Rhino and Grasshopper plugins with Mac or cross-platform builds. Check the macOS row for your Rhino version.",
    filters: { platforms: ["macos"] },
  },
  {
    slug: "rhino-9",
    icon: 9,
    label: "Rhino 9",
    description:
      "Each package has a build tagged for Rhino 9. Package Manager may offer a build for an earlier Rhino version instead.",
    filters: { rhinoVersions: [9], targeted: true },
  },
] satisfies {
  slug: string;
  icon: CompatibilityValue;
  label: string;
  heading?: string;
  title?: string;
  description: string;
  filters: Partial<CompatibilityFilters>;
}[];

export const collections = pages.map((page) => ({
  ...page,
  url: "/" + page.slug + "/",
  heading: page.heading ?? page.label + " plugins",
}));
