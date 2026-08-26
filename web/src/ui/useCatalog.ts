import { useEffect, useState } from "react";
import { parseCatalog } from "../catalog/parse";
import type { Catalog } from "../catalog/types";

const defaultCatalogUrl = "https://rhinopackages.blob.core.windows.net/packages/catalog-2.json";

type CatalogState =
  | { status: "loading" }
  | { status: "ready"; catalog: Catalog }
  | { status: "error"; message: string };

export function useCatalog() {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<CatalogState>({ status: "loading" });

  useEffect(() => {
    const abort = new AbortController();
    const catalogUrl = import.meta.env.VITE_CATALOG_URL ?? defaultCatalogUrl;

    void fetch(catalogUrl, { signal: abort.signal, cache: "no-cache" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
        const value: unknown = await response.json();
        return parseCatalog(value);
      })
      .then((catalog) => setState({ status: "ready", catalog }))
      .catch((error: unknown) => {
        if (abort.signal.aborted) return;
        const message = error instanceof Error ? error.message : "An unknown error occurred";
        setState({ status: "error", message });
      });

    return () => abort.abort();
  }, [revision]);

  function retry() {
    setState({ status: "loading" });
    setRevision((value) => value + 1);
  }

  return { state, retry };
}
