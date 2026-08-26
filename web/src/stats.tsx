import { catalogStatistics, isCatalogStale } from "./catalog/statistics";
import { mount } from "./mount";
import { Layout } from "./ui/shared/Layout";
import { ErrorPanel, LoadingPanel } from "./ui/shared/Status";
import { useCatalog } from "./ui/useCatalog";

function StatsPage() {
  const { state, retry } = useCatalog();

  if (state.status === "loading") {
    return (
      <Layout page="stats">
        <LoadingPanel />
      </Layout>
    );
  }

  if (state.status === "error") {
    return (
      <Layout page="stats">
        <ErrorPanel message={state.message} onRetry={retry} />
      </Layout>
    );
  }

  const { catalog } = state;
  return (
    <Layout page="stats">
      <section className="shadow-card mx-auto max-w-2xl rounded-lg border border-gray-200 bg-white p-6 sm:p-9">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-gray-950">
            Catalog statistics
          </h1>
          {isCatalogStale(catalog) && (
            <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">
              Update overdue
            </span>
          )}
        </div>
        <dl className="mt-6 divide-y divide-gray-100">
          {catalogStatistics(catalog).map((statistic) => (
            <div key={statistic.label} className="grid grid-cols-2 gap-5 py-3 text-sm">
              <dt className="font-medium text-gray-700">{statistic.label}</dt>
              <dd className="text-right text-gray-950 tabular-nums">{statistic.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Layout>
  );
}

mount(<StatsPage />);
