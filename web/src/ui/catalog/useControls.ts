import { useEffect, useState } from "react";
import {
  controlsToQuery,
  defaultControls,
  parseControls,
  type ControlState,
} from "../../catalog/query";

export function useControls() {
  const [controls, setControls] = useState<ControlState>(() =>
    parseControls(new URLSearchParams(window.location.search)),
  );

  useEffect(() => {
    const restore = () => setControls(parseControls(new URLSearchParams(window.location.search)));
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  function update(patch: Partial<ControlState>, history: "push" | "replace" = "push") {
    const next = { ...controls, page: 0, ...patch };
    setControls(next);
    const url = `${window.location.pathname}${controlsToQuery(next)}${window.location.hash}`;
    if (history === "replace") window.history.replaceState(undefined, "", url);
    else window.history.pushState(undefined, "", url);
  }

  function reset() {
    setControls(defaultControls);
    window.history.pushState(undefined, "", window.location.pathname);
  }

  return { controls, update, reset };
}
