import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { collectOwners } from "../catalog/publishers";
import { selectPackages, type CatalogResults } from "../catalog/filter";
import {
  controlsToQuery,
  defaultControls,
  emptyFilters,
  readSort,
  type ControlState,
} from "../catalog/query";
import { loadIndex } from "../catalog/searchIndex";
import { packageCount } from "../catalog/format";
import type { Catalog } from "../catalog/types";
import { pluginDevelopmentUrl } from "../links";
import { activeFilters, ClearFilters, FilterDialog, FilterPanel } from "./FilterPanel";
import { Footer } from "./Footer";
import { PackageList } from "./PackageList";
import { Icon } from "./Icons";
import {
  readControls,
  rememberPosition,
  restorePosition,
  savePreferences,
  writeControls,
} from "./galleryHistory";

function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const check = () => setVisible(window.scrollY > window.innerHeight);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  if (!visible) return;
  return (
    <button
      type="button"
      aria-label="Back to top"
      title="Back to top"
      onClick={() => {
        window.scrollTo(0, 0);
        document.getElementById("main-content")?.focus({ preventScroll: true });
      }}
      className="control bg-surface fixed right-5 bottom-5 z-10 size-10 p-0 shadow-md"
    >
      <Icon name="up" className="size-5" />
    </button>
  );
}

export default function Gallery({
  first,
  weekly,
  fetchedAt,
}: {
  first: CatalogResults;
  weekly: boolean;
  fetchedAt: string;
}) {
  const [catalog, setCatalog] = useState<Catalog>();
  const [error, setError] = useState<string>();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [controls, setControls] = useState(defaultControls);
  const search = useRef<HTMLInputElement>(null);
  const restoring = useRef(true);
  const owners = useMemo(() => collectOwners(catalog?.packages ?? []), [catalog]);
  const results = useMemo(
    () => (catalog ? selectPackages(catalog.packages, controls, catalog.weekly) : first),
    [catalog, controls, first],
  );
  const active = activeFilters(controls, owners);
  const unavailable = !!error && !!controlsToQuery(controls);
  const popularity = catalog?.weekly ?? weekly;

  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.restoring) root.dataset.restoring = "loading";
    const controller = new AbortController();
    loadIndex(controller.signal)
      .then((data) => {
        setControls(readControls(data.weekly));
        setCatalog(data);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setControls(readControls(weekly));
        setError(
          reason instanceof SyntaxError ? "This search index is invalid." : "Couldn’t load search.",
        );
      });
    return () => controller.abort();
  }, [weekly]);

  useLayoutEffect(() => {
    if (!catalog && !error) return;
    delete document.documentElement.dataset.restoring;
    if (!catalog || !restoring.current) return;
    restoring.current = false;
    return restorePosition(results.page);
  }, [catalog, error, results]);

  useEffect(() => {
    if (!catalog || controls.page === results.page) return;
    const url = new URL(location.href);
    if (results.page) url.searchParams.set("page", String(results.page));
    else url.searchParams.delete("page");
    history.replaceState(history.state, "", url);
  }, [catalog, controls.page, results.page]);

  useEffect(() => {
    function restore() {
      restoring.current = true;
      setFiltersOpen(false);
      setControls(readControls(popularity));
    }
    history.scrollRestoration = "manual";
    window.addEventListener("popstate", restore);
    window.addEventListener("pagehide", rememberPosition);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("pagehide", rememberPosition);
    };
  }, [popularity]);

  function more() {
    const next = { ...controls, page: results.page + 1 };
    writeControls(next, true);
    setControls(next);
  }

  function update(patch: Partial<ControlState>, replace = false) {
    const next = { ...controls, ...patch, page: 0 };
    if (!replace) rememberPosition();
    if (window.scrollY > 0) window.scrollTo(0, 0);
    savePreferences(controls, next);
    writeControls(next, replace);
    setControls(next);
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        (event.target instanceof HTMLElement && event.target.matches("input, textarea")) ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      search.current?.focus();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <div className="gallery">
      <div id="tools">
        <label className="search-field">
          <Icon name="search" className="text-muted size-4.5" />
          <input
            ref={search}
            disabled={!catalog}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                if (controls.search) update({ search: "" }, true);
                else e.currentTarget.blur();
              }
            }}
            type="search"
            aria-label="Search packages"
            aria-keyshortcuts="/"
            value={controls.search}
            onChange={(event) => update({ search: event.currentTarget.value }, true)}
            placeholder="Search packages"
            className="placeholder:text-muted lg:text-ui h-full min-w-0 flex-1 text-base focus-visible:outline-none"
          />
          {!controls.search && (
            <kbd className="text-muted border-line hidden rounded-sm border px-1.5 py-0.5 text-xs lg:block">
              /
            </kbd>
          )}
        </label>

        <button
          type="button"
          aria-label="Filters"
          disabled={!catalog}
          aria-haspopup="dialog"
          className="control justify-self-start lg:hidden"
          onClick={() => {
            rememberPosition();
            setFiltersOpen(true);
          }}
        >
          <Icon name="filters" /> Filters
        </button>

        <label className="sort relative flex items-center">
          <Icon name="sort" className="pointer-events-none absolute left-3 max-[370px]:hidden" />
          <select
            aria-label="Sort packages"
            autoComplete="off"
            disabled={!catalog}
            className="picker px-9 text-left max-[370px]:pl-3"
            value={results.sort}
            onChange={(event) => update({ sort: readSort(event.currentTarget.value, popularity) })}
          >
            {controls.search.trim() && <option value="relevance">Best match</option>}
            <option value="weekly" disabled={!popularity}>
              Popular this week{!popularity && " (unavailable)"}
            </option>
            <option value="downloads">Most downloaded</option>
            <option value="updated">Recently updated</option>
            <option value="added">Recently added</option>
          </select>
          <Icon
            name="down"
            className="pointer-events-none absolute right-3 motion-safe:transition-transform"
          />
        </label>
      </div>
      <div className="text-ui mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1 className="font-medium">Rhino and Grasshopper plugins</h1>
        <span className="text-muted tabular-nums" role="status">
          <span className="restoring">Loading packages…</span>
          <span>{unavailable ? "Search unavailable" : packageCount(results.total)}</span>
        </span>
      </div>

      <aside className="sidebar" aria-label="Package filters">
        <FilterPanel controls={controls} owners={owners} update={update} disabled={!catalog} />
        <ClearFilters disabled={!catalog || !active.length} onClick={() => update(emptyFilters)} />
        <Footer sidebar />
      </aside>
      <div className="min-w-0 pb-8">
        {error && (
          <p role="alert" className="text-warning mb-4">
            {error}{" "}
            <button type="button" className="link underline" onClick={() => location.reload()}>
              Try again
            </button>{" "}
            or{" "}
            <a className="link underline" href="/packages/">
              browse all packages
            </a>
            .
          </p>
        )}
        <section
          id="results"
          hidden={unavailable}
          aria-label="Package results"
          aria-busy={!catalog && !error}
        >
          {active.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2 lg:hidden">
              {active.map(({ label, icon, remove }, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => update(remove)}
                  aria-label={"Remove " + label}
                  className="filter-choice max-w-full"
                  data-active
                >
                  {icon}
                  <span className="truncate">{label}</span>
                  <Icon name="close" className="text-muted" />
                </button>
              ))}
              {active.length > 1 && <ClearFilters onClick={() => update(emptyFilters)} />}
            </div>
          )}

          <PackageList
            results={results}
            controls={controls}
            fetchedAt={catalog?.fetchedAt ?? fetchedAt}
            onSearch={(search) => {
              update({ search });
              requestAnimationFrame(() =>
                document.querySelector<HTMLAnchorElement>("#packages h2 a")?.focus(),
              );
            }}
            onReset={() => update(defaultControls)}
            onMore={catalog && !filtersOpen ? more : undefined}
          />
          {catalog && controls.search.trim() && results.packages.length === results.total && (
            <aside className="panel mt-4 px-5 py-6 text-center sm:px-7">
              <h2 className="text-base font-semibold text-balance">
                Need something more specific?
              </h2>
              <a
                className="icon-link text-ui mt-1.5 min-h-8 text-balance"
                href={pluginDevelopmentUrl}
                data-visose={results.total === 0 ? "empty_search" : "search_end"}
              >
                Custom Rhino and Grasshopper plugins by visose{" "}
                <Icon name="external" className="size-3.5" />
              </a>
            </aside>
          )}
        </section>
        <BackToTop />
      </div>
      {catalog && filtersOpen && (
        <FilterDialog
          controls={controls}
          owners={owners}
          packages={catalog.packages}
          onClose={() => setFiltersOpen(false)}
          onApply={(filters) => {
            if (controlsToQuery(filters) !== controlsToQuery(controls)) update(filters);
            setFiltersOpen(false);
          }}
        />
      )}
    </div>
  );
}
