import { marked } from "marked";
import sanitize from "sanitize-html";
import { isWebUrl } from "./validation";

export function descriptionHtml(text: string) {
  return sanitize(marked.parse(text, { async: false, breaks: true }), {
    allowedTags: [
      "p",
      "br",
      "strong",
      "em",
      "a",
      "ul",
      "ol",
      "li",
      "code",
      "pre",
      "blockquote",
      "h3",
      "h4",
    ],
    allowedAttributes: { a: ["href", "rel"] },
    allowedSchemes: ["https", "http"],
    allowProtocolRelative: false,
    transformTags: {
      h1: "h3",
      h2: "h3",
      a: sanitize.simpleTransform("a", { rel: "nofollow ugc noreferrer" }),
    },
    exclusiveFilter: ({ tag, attribs }) =>
      tag === "a" && !isWebUrl(attribs.href) ? "excludeTag" : false,
  });
}

export function plainDescription(html: string) {
  // Only block boundaries separate words. Inline markup can be part of a word.
  const spaced = html.replace(/<br\s*\/?>|<\/(?:p|li|blockquote|pre|h3|h4)>/g, " ");
  return sanitize(spaced, { allowedTags: [], allowedAttributes: {} })
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ")
    .trim();
}
