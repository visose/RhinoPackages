import { useState } from "react";
import { collectOwners, selectPackages } from "./catalog/filter";
import { isCatalogStale } from "./catalog/statistics";
import { mount } from "./mount";
import { FilterPanel } from "./ui/catalog/FilterPanel";
import { PackageList } from "./ui/catalog/PackageList";
import { useControls } from "./ui/catalog/useControls";
import { Layout } from "./ui/shared/Layout";
import { ErrorPanel, LoadingPanel } from "./ui/shared/Status";
import { useCatalog } from "./ui/useCatalog";

function CatalogPage() {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { state, retry } = useCatalog();
  const { controls, update, reset } = useControls();

  if (state.status === "loading") {
    return (
      <Layout page="home">
        <LoadingPanel />
      </Layout>
    );
  }

  if (state.status === "error") {
    return (
      <Layout page="home">
        <ErrorPanel message={state.message} onRetry={retry} />
      </Layout>
    );
  }

  const { catalog } = state;
  const owners = collectOwners(catalog.packages);
  const results = selectPackages(catalog.packages, controls);
  return (
    <Layout page="home">
      <h1 className="sr-only">Rhino packages</h1>
      {isCatalogStale(catalog) && (
        <p
          role="status"
          className="mb-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          This catalog has not been refreshed in more than 12 hours. Some package details may be out
          of date.
        </p>
      )}
      {catalog.packages.length === 0 ? (
        <section className="shadow-card rounded-lg border border-gray-200 bg-white px-6 py-16 text-center">
          <h2 className="font-semibold text-gray-950">The catalog is empty</h2>
          <p className="mt-2 text-sm text-gray-600">
            No valid packages were published in the latest registry refresh.
          </p>
        </section>
      ) : (
        <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
          <div className="mb-5 rounded-lg border border-gray-200 bg-white p-4 lg:mb-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
            <button
              type="button"
              className="flex w-full cursor-pointer items-center gap-2 font-semibold text-gray-900 lg:hidden"
              aria-controls="package-filters"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <span aria-hidden="true">{filtersOpen ? "▾" : "▸"}</span>
              Search and filters
            </button>
            <aside
              id="package-filters"
              className={filtersOpen ? "mt-5 lg:mt-0 lg:block" : "hidden lg:block"}
              aria-label="Package filters"
            >
              <FilterPanel controls={controls} owners={owners} onUpdate={update} onReset={reset} />
            </aside>
          </div>
          <PackageList
            results={results}
            page={controls.page}
            onPage={(page) => update({ page })}
            onOwner={(owner) => update({ owner })}
            onReset={reset}
          />
        </div>
      )}
    </Layout>
  );
}

mount(<CatalogPage />);
