import type { APIRoute } from "astro";
import { index } from "../../data";

export function getStaticPaths() {
  return index.packages.map(({ id, downloads }) => ({ params: { id }, props: { downloads } }));
}

export const GET: APIRoute<{ downloads: number }> = ({ props }) => {
  const count = props.downloads.toLocaleString("en-US");
  const width = 88 + count.length * 8;
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22" role="img" aria-label="Rhino Packages: ${count} downloads">
  <title>Rhino Packages: ${count} downloads</title>
  <rect width="100%" height="22" rx="5" fill="#242428"/>
  <path fill="#40664c" d="M74 0H${width - 5}q5 0 5 5v12q0 5-5 5H74z"/>
  <g fill="white" text-anchor="middle" font-family="Verdana,Arial,sans-serif" font-size="11">
    <text x="37" y="15">downloads</text>
    <text x="${(74 + width) / 2}" y="15">${count}</text>
  </g>
</svg>`,
    { headers: { "Content-Type": "image/svg+xml" } },
  );
};
