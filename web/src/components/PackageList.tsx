import { memo, useEffect, useMemo, useRef } from "react";
import { cardCompatibility, updatedAt } from "../catalog/compatibility";
import type { CatalogResults } from "../catalog/filter";
import type { Filters, Sort } from "../catalog/query";
import {
  cardDescription,
  packagePath,
  publisherPath,
  installUrl,
  isNewPackage,
  relativeDate,
} from "../catalog/format";
import type { Package } from "../catalog/types";
import { CompatibilityIcon, Icon, PackageIcon } from "./Icons";

export function PackageList({
  results,
  controls,
  fetchedAt,
  onMore,
  onSearch,
  onReset,
}: {
  results: CatalogResults;
  controls: Filters & { search: string };
  fetchedAt: string;
  onMore?: () => void;
  onSearch: (search: string) => void;
  onReset: () => void;
}) {
  const { suggestion } = results;
  const { owner, platforms, rhinoVersions, hosts, targeted, stable } = controls;
  const filters = useMemo(
    () => ({ owner, platforms, rhinoVersions, hosts, targeted, stable }),
    [owner, platforms, rhinoVersions, hosts, targeted, stable],
  );
  if (results.total === 0)
    return (
      <section
        className="panel px-5 py-16 text-center"
        data-empty-search={controls.search.trim() ? "" : undefined}
      >
        <Icon name="search" className="bg-canvas text-muted mx-auto mb-4 size-12 rounded-xl p-3" />
        <h2 className="text-lg font-semibold">No matching packages</h2>
        <p className="text-muted mt-2 text-sm" role="status">
          {suggestion ? (
            <>
              Did you mean{" "}
              <button
                type="button"
                className="link wrap-anywhere underline"
                onClick={() => onSearch(suggestion)}
              >
                {suggestion}
              </button>
              ?
            </>
          ) : (
            "Try fewer keywords or remove a filter."
          )}
        </p>
        <button type="button" className="control mt-5" onClick={onReset}>
          <Icon name="reset" />
          Reset search and filters
        </button>
      </section>
    );

  return (
    <>
      <ul className="@container grid grid-cols-1 gap-4" id="packages">
        {results.packages.map((pkg) => (
          <PackageCard
            key={pkg.id}
            pkg={pkg}
            controls={filters}
            sort={results.sort}
            fetchedAt={fetchedAt}
          />
        ))}
      </ul>
      {onMore && results.packages.length < results.total && <LoadMore onMore={onMore} />}
      <span className="sr-only" role="status">
        {results.packages.length} of {results.total} packages shown
      </span>
    </>
  );
}

function LoadMore({ onMore }: { onMore: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = button.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry?.isIntersecting &&
          !element.matches(":focus") &&
          !document.querySelector("dialog[open]")
        )
          onMore();
      },
      { rootMargin: "0px 0px 450px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [onMore]);
  return (
    <button
      ref={button}
      type="button"
      className="control mx-auto mt-6 flex"
      onClick={() => {
        const last = document.querySelector("#packages > li:last-child");
        onMore();
        requestAnimationFrame(() =>
          last?.nextElementSibling?.querySelector<HTMLAnchorElement>("h2 a")?.focus(),
        );
      }}
    >
      Load more <Icon name="down" />
    </button>
  );
}

export const PackageCard = memo(function PackageCard({
  pkg,
  sort,
  fetchedAt,
  controls,
}: {
  controls: Filters;
  pkg: Package;
  sort: Sort;
  fetchedAt: string;
}) {
  const { options: supported, versions, prerelease: preview } = cardCompatibility(pkg, controls);
  const publisher = pkg.owners.find((o) => o.id === controls.owner) ?? pkg.owners[0];
  const supportedLabels = supported.map((item) => item.label).join(", ");
  const fresh = isNewPackage(pkg.addedAt, Date.parse(fetchedAt));
  const updated = updatedAt(pkg, controls);
  const downloads = sort === "weekly" ? pkg.weekly : pkg.downloads;
  return (
    <li id={"pkg-" + pkg.id} className="package-card">
      <PackageIcon pkg={pkg} />
      <h2>
        <a href={packagePath(pkg.id)}>{pkg.id}</a>
        <span
          className="text-muted min-w-0 truncate text-xs font-normal tracking-normal tabular-nums"
          title={"Matching versions: " + versions.join(", ")}
        >
          v{versions[0] ?? pkg.version}
        </span>
        {fresh && <span className="pill text-highlight">New</span>}
        {preview && (
          <span className="warning-pill">
            {pkg.prerelease || versions.length === 1 ? "Pre-release" : "Includes pre-release"}
          </span>
        )}
        {pkg.status === "stale" && <span className="warning-pill">Stale</span>}
      </h2>
      <div className="text-muted mt-0.5 flex items-center gap-1.5 text-xs leading-5">
        {publisher ? (
          <a
            className="publisher-link relative truncate focus-visible:-outline-offset-1"
            href={publisherPath(publisher.id)}
          >
            {publisher.name}
          </a>
        ) : (
          <span className="truncate">{pkg.authors || "Unknown author"}</span>
        )}
        {pkg.owners.length > 1 && (
          <span className="shrink-0">
            +{pkg.owners.length - 1} <span className="sr-only">more publisher accounts</span>
          </span>
        )}
      </div>
      <div className="card-metrics">
        {sort === "added" || sort === "updated" ? (
          <span className="flex items-center gap-1 tabular-nums">
            <Icon name="calendar" className="size-3.5" />
            <span className="@max-xl:sr-only">{sort === "added" ? "Added" : "Updated"}</span>
            {relativeDate(sort === "added" ? pkg.addedAt : updated, fetchedAt)}
          </span>
        ) : (
          <>
            {downloads === undefined ? (
              "Unavailable"
            ) : (
              <span className="download flex items-center gap-1 tabular-nums before:size-3.5">
                {downloads.toLocaleString("en-US")}
                <span className="@max-xl:sr-only">
                  {sort === "weekly" ? "this week" : "downloads"}
                </span>
              </span>
            )}
            <span className="hidden items-center gap-1.5 @xl:flex">
              <Icon name="clock" className="size-3.5" />
              Updated {relativeDate(updated, fetchedAt)}
            </span>
          </>
        )}
      </div>
      <a
        href={packagePath(pkg.id)}
        tabIndex={-1}
        aria-label={pkg.id + ": " + supportedLabels}
        className="card-compatibility"
      >
        {supported.map(({ key, value, inferred, label }, i) => (
          <CompatibilityIcon
            key={value}
            value={value}
            inferred={inferred}
            title={
              typeof value !== "number"
                ? label
                : label +
                  (inferred
                    ? ": Yak can offer an earlier build or one tagged “any”."
                    : ": The publisher tagged a build for this version.")
            }
            separated={i > 0 && supported[i - 1]?.key !== key}
          />
        ))}
      </a>
      <p className="card-description">
        {cardDescription(pkg.description) || "No description supplied."}
      </p>
      <a
        className="control download"
        href={installUrl(pkg.id)}
        aria-label={"Install " + pkg.id + " in Rhino"}
        title="Open in Rhino Package Manager"
      >
        Install
      </a>
      <button
        type="button"
        className="control mobile-share"
        data-share={packagePath(pkg.id)}
        aria-label={"Share " + pkg.id}
      >
        <Icon name="share" />
        <span aria-live="polite">Share</span>
      </button>
    </li>
  );
});
