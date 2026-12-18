import { pageSize } from "../catalog/filter";
import {
  controlsToQuery,
  initialQuery,
  parseControls,
  savedFilters,
  type ControlState,
} from "../catalog/query";

export function readControls(weekly: boolean) {
  // A Back/Forward visit should restore that entry, not today's device settings.
  const url = new URL(location.href);
  if (history.state === null) {
    let saved = "";
    try {
      saved = localStorage.getItem("rhino-filters") ?? "";
    } catch {
      /* Optional preferences. */
    }
    url.search = initialQuery(url.search, saved).toString();
    history.replaceState({}, "", url);
  }
  return parseControls(url.searchParams, weekly);
}

export function rememberPosition() {
  // A modal hides the underlying cards. Keep the position saved before it opened.
  if (document.querySelector("dialog[open]")) return;
  // Offscreen cards use estimated heights. Restore a visible card, not just a pixel offset.
  const list = document.getElementById("packages")?.getBoundingClientRect();
  const x = list ? list.left + list.width / 2 : 0;
  const y = window.innerHeight / 2;
  const card =
    document.elementFromPoint(x, y)?.closest(".package-card") ??
    document.elementFromPoint(x, y + 16)?.closest(".package-card");
  history.replaceState(
    {
      scroll: window.scrollY,
      card: card?.id,
      offset: card?.getBoundingClientRect().top,
    },
    "",
  );
}

export function restorePosition(page: number) {
  const state: unknown = history.state;
  const entry = state && typeof state === "object" ? state : {};
  const top = "scroll" in entry && typeof entry.scroll === "number" ? entry.scroll : undefined;
  const card = "card" in entry ? entry.card : undefined;
  const offset = "offset" in entry ? entry.offset : undefined;
  window.scrollTo(0, top ?? 0);
  if (top === 0 || (top === undefined && !page)) return;

  const saved = typeof card === "string" ? document.getElementById(card) : undefined;
  const start =
    top === undefined ? document.querySelectorAll(".package-card")[page * pageSize] : undefined;
  // Offscreen cards replace estimated heights with real ones after scrolling.
  const align = () => {
    if (saved && typeof offset === "number")
      window.scrollBy(0, saved.getBoundingClientRect().top - offset);
    else start?.scrollIntoView();
  };
  align();
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(align);
  });
  return () => cancelAnimationFrame(frame);
}

export function writeControls(controls: ControlState, replace: boolean) {
  const url = "/" + controlsToQuery(controls);
  if (replace || url === location.pathname + location.search) history.replaceState({}, "", url);
  else history.pushState({}, "", url);
}

export function savePreferences(controls: ControlState, next: ControlState) {
  const saved = savedFilters(next).toString();
  if (saved === savedFilters(controls).toString()) return;
  try {
    if (saved) localStorage.setItem("rhino-filters", saved);
    else localStorage.removeItem("rhino-filters");
  } catch {
    /* Filtering also works without storage. */
  }
}
