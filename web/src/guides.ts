import type { MarkdownInstance } from "astro";
import type { IconName } from "./components/Icons";

type Guide = MarkdownInstance<{
  title: string;
  description: string;
  order: number;
  icon: IconName;
  packages?: string[];
}>;

export const guides = Object.values(import.meta.glob<Guide>("./pages/guides/*.md", { eager: true }))
  .map(({ url, frontmatter }) => {
    if (!url) throw new Error("Missing guide URL: " + frontmatter.title);
    return { url, ...frontmatter };
  })
  .sort((a, b) => a.order - b.order);
