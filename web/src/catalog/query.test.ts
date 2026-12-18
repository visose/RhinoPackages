import { describe, expect, it } from "vitest";
import { controlsToQuery, initialQuery, parseControls, sortFor } from "./query";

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
      sort: undefined,
      page: 0,
    });
  });

  it("keeps shared selections unique and rejects non-decimal numbers", () => {
    const params = new URLSearchParams(
      "rhino=9&rhino=9&rhino=7e0&platform=macos&platform=macos&owner=0x10&page=1e3",
    );
    expect(parseControls(params)).toMatchObject({
      rhinoVersions: [9],
      platforms: ["macos"],
      owner: undefined,
      page: 0,
    });
  });

  it("round-trips an explicit download sort during search", () => {
    const query = "?search=mesh+tools&stable=1&targeted=1&sort=downloads&page=1";
    const controls = parseControls(new URLSearchParams(query));
    expect(controls).toMatchObject({ stable: true, targeted: true, sort: "downloads" });
    expect(controlsToQuery(controls)).toBe(query);
  });

  it("applies preferences only to visits without shared controls", () => {
    const saved = "?rhino=8&platform=macos&host=rhino&stable=1&owner=4";
    const query = initialQuery("?utm_source=ref", saved);
    expect(query.toString()).toBe("utm_source=ref&platform=macos&rhino=8");
    const controls = parseControls(query, true);
    expect(controls).toMatchObject({ rhinoVersions: [8], platforms: ["macos"] });
    expect(parseControls(initialQuery("?owner=1", saved), true)).toMatchObject({
      rhinoVersions: [],
      platforms: [],
      owner: 1,
    });
    expect(sortFor(controls, true)).toBe("weekly");
    expect(initialQuery("?sort=weekly", saved).toString()).toBe("sort=weekly");
    expect(sortFor(parseControls(new URLSearchParams("sort=weekly")), false)).toBe("downloads");
  });

  it("uses best match unless a valid sort was chosen, even when it equals the default", () => {
    const auto = parseControls(new URLSearchParams("sort=invalid&search=tool"), true);
    expect(sortFor(auto, true)).toBe("relevance");
    expect(sortFor({ ...auto, search: "" }, true)).toBe("weekly");
    const explicit = parseControls(new URLSearchParams("sort=downloads"));
    expect(controlsToQuery(explicit)).toBe("?sort=downloads");
    expect(sortFor({ ...explicit, search: "tool" }, false)).toBe("downloads");
  });
});
