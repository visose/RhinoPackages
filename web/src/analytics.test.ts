import { expect, it } from "vitest";
import { analyticsEnabled, pageDetails } from "./analytics";

it("defaults to on and respects an opt-out even alongside other cookies", () => {
  expect(analyticsEnabled("")).toBe(true);
  expect(analyticsEnabled("other-rhino-ga-consent=no")).toBe(true);
  expect(analyticsEnabled("theme=dark; rhino-ga-consent=no")).toBe(false);
  expect(analyticsEnabled("rhino-ga-consent=yes; rhino-ga-consent=no")).toBe(false);
});

it("keeps searches, fragments and referring paths out of analytics", () => {
  const url = "https://www.rhinopackages.com/packages/Robots/";
  expect(
    pageDetails(url + "?search=private#downloads", "https://www.google.com/search?q=private"),
  ).toEqual({
    page_location: url,
    page_referrer: "https://www.google.com/",
  });
  expect(pageDetails(url, "").page_referrer).toBe("");
  expect(pageDetails(url, "file:///private").page_referrer).toBe("");
});
