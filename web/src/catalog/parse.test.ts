import { describe, expect, it } from "vitest";
import { parseCatalog } from "./parse";
import { catalogFixture, packageFixture } from "../test/fixture";

describe("parseCatalog", () => {
  it("returns the v2 contract", () => {
    expect(parseCatalog(catalogFixture())).toEqual(catalogFixture());
  });

  it("rejects unsafe package URLs", () => {
    const value = catalogFixture();
    const pkg = value.packages[0];
    if (pkg === undefined) throw new Error("The fixture must contain a package");
    value.packages[0] = { ...pkg, homepageUrl: "javascript:alert(1)" };

    expect(() => parseCatalog(value)).toThrow("catalog.packages[0].homepageUrl is invalid");
  });

  it("rejects a package without supported compatibility", () => {
    const value = catalogFixture([packageFixture({ compatibility: [] })]);

    expect(() => parseCatalog(value)).toThrow("catalog.packages[0].compatibility is invalid");
  });
});
