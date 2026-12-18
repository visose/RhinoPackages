import { expect, it } from "vitest";
import { packageFixture } from "../test/fixture";
import { collectOwners, publisherIndex } from "./publishers";

it("separates same-name accounts and counts only published packages toward downloads", () => {
  const owner = { id: 1, name: "Sam Lee" };
  const first = packageFixture({ owners: [owner, owner], authors: "Sam Lee", downloads: 12 });
  const second = packageFixture({ owners: [{ id: 2, name: "SAM LEE" }], downloads: 27 });
  const credit = packageFixture({ authors: "Other, Sam Lee; Sam Lee" });
  const partial = packageFixture({ authors: "Sam Lee Jones" });
  const { accounts, byName } = publisherIndex([first, second, credit, partial]);
  expect(byName.get("sam lee")).toHaveLength(2);
  expect(accounts.get(1)).toMatchObject({ published: [first], downloads: 12, credits: [credit] });
  expect(accounts.get(2)).toMatchObject({ published: [second], downloads: 27, credits: [credit] });
});

it("distinguishes publisher accounts without changing their searchable names", () => {
  const owners = [
    { id: 1, name: "Dom" },
    { id: 2, name: "dom" },
    { id: 3, name: "Diego Apellániz" },
  ];
  const pkg = packageFixture({ owners });
  const options = collectOwners([pkg, pkg]);
  expect(options.map((item) => item.name).sort()).toEqual(["Diego Apellániz", "Dom #1", "dom #2"]);
  expect(owners[0]?.name).toBe("Dom");
});
