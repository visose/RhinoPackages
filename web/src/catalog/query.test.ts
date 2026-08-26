import { describe, expect, it } from "vitest";
import { controlsToQuery, parseControls } from "./query";

describe("query state", () => {
  it("restores semantic filters", () => {
    const params = new URLSearchParams(
      "owner=42&search=mesh&platform=windows&platform=macos&rhino=9&host=grasshopper&sort=updated&page=2",
    );
    expect(parseControls(params)).toEqual({
      owner: 42,
      search: "mesh",
      platforms: ["windows", "macos"],
      rhinoVersions: [9],
      hosts: ["grasshopper"],
      sort: "updated",
      page: 2,
    });
  });

  it("serializes semantic filters", () => {
    expect(
      controlsToQuery({
        owner: 42,
        search: "mesh",
        platforms: ["windows"],
        rhinoVersions: [9],
        hosts: ["rhino"],
        sort: "updated",
        page: 3,
      }),
    ).toBe("?owner=42&search=mesh&platform=windows&rhino=9&host=rhino&sort=updated&page=3");
  });

  it("ignores unsupported values", () => {
    expect(
      parseControls(new URLSearchParams("owner=-1&platform=linux&rhino=6&sort=random&page=nope")),
    ).toEqual({
      owner: undefined,
      search: "",
      platforms: [],
      rhinoVersions: [],
      hosts: [],
      sort: "downloads",
      page: 0,
    });
  });
});
