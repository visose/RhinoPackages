import type { APIRoute, InferGetStaticPropsType } from "astro";
import { escapeXml, packageBadges } from "../../catalog/format";
import { index } from "../../data";

export function getStaticPaths() {
  return index.packages
    .flatMap(packageBadges)
    .map((props) => ({ params: { path: props.path }, props }));
}

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({ props }) => {
  const { label, value, title } = props;
  const width = 88 + value.length * 8;
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22" role="img" aria-labelledby="title">
  <title id="title">Rhino Packages: ${escapeXml(title)}</title>
  <rect width="100%" height="22" rx="5" fill="#242428"/>
  <path fill="#40664c" d="M74 0H${width - 5}q5 0 5 5v12q0 5-5 5H74z"/>
  <g fill="white" text-anchor="middle" font-family="Verdana,Arial,sans-serif" font-size="11">
    <text x="37" y="15">${label}</text>
    <text x="${(74 + width) / 2}" y="15">${escapeXml(value)}</text>
  </g>
</svg>`,
    { headers: { "Content-Type": "image/svg+xml" } },
  );
};
