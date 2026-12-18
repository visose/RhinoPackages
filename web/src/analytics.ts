const lifetime = 180 * 24 * 60 * 60;
const preference = "rhino-ga-consent";
const domain = "rhinopackages.com";

const visoseEvents = new Map([
  ["sidebar", "visose_click_sidebar"],
  ["empty_search", "visose_click_empty_search"],
  ["search_end", "visose_click_search_end"],
  ["package", "visose_click_package"],
  ["about", "visose_click_about"],
  ["footer", "visose_click_footer"],
  ["sidebar_credit", "visose_click_sidebar_credit"],
  ["about_robots", "visose_click_about_robots"],
]);

declare global {
  interface Window {
    dataLayer?: IArguments[];
    [key: `ga-disable-${string}`]: boolean;
  }
}

export function analyticsEnabled(cookies: string) {
  return !cookies.split(/;\s*/).includes(preference + "=no");
}

export function pageDetails(canonical: string, referrer: string) {
  const page = new URL(canonical);
  const source = URL.parse(referrer);
  return {
    page_location: page.origin + page.pathname,
    page_referrer: source && /^https?:$/.test(source.protocol) ? source.origin + "/" : "",
  };
}

const gtag: (...args: unknown[]) => void = function () {
  // eslint-disable-next-line prefer-rest-params -- gtag.js expects Arguments, not an array.
  window.dataLayer?.push(arguments);
};

function loadTag(id: string, canonical: string) {
  window.dataLayer = [];
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("js", new Date());
  gtag("config", id, {
    ...pageDetails(canonical, document.referrer),
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: domain,
    cookie_expires: lifetime,
    cookie_update: false,
  });
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.append(script);
}

export function setupAnalytics() {
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical || window.top !== window) return;
  const page = canonical.href;
  const production = ["https://" + domain, "https://www." + domain].includes(location.origin);
  const id = production ? document.body.dataset.gaId : undefined;
  const toggle = document.querySelector<HTMLInputElement>("#analytics");
  if (!id && !toggle) return;
  const status = document.getElementById("analytics-status");
  if (production && !id) {
    if (status) status.textContent = "Analytics is currently disabled.";
    return;
  }
  const scope = production ? "; Domain=" + domain + "; Secure" : "";
  function read() {
    try {
      return navigator.cookieEnabled && analyticsEnabled(document.cookie);
    } catch {
      return false;
    }
  }

  let loaded = false;
  function refresh() {
    const allowed = read();
    if (toggle) toggle.checked = allowed;
    if (!id) return;
    window[`ga-disable-${id}`] = !allowed;
    if (allowed && !loaded) {
      loaded = true;
      loadTag(id, page);
    } else if (!allowed && loaded) {
      loaded = false;
      gtag("consent", "update", { analytics_storage: "denied" });
      location.reload();
    }
  }

  if (toggle && status) {
    toggle.closest("label")?.removeAttribute("hidden");
    const note = production ? "" : "Preview only. No data is sent to Google.";
    status.textContent = note;
    toggle.onchange = () => {
      const allow = toggle.checked;
      try {
        document.cookie = `${preference}=no; Path=/; SameSite=Lax; Max-Age=${allow ? 0 : lifetime}${scope}`;
        if (!allow && id) {
          for (const name of ["_ga", "_ga_" + id.slice(2)])
            document.cookie = name + "=; Path=/; Max-Age=0" + scope;
        }
      } catch {
        // Browsers can block cookies, including silently.
      }
      refresh();
      status.textContent =
        toggle.checked === allow ? note : "Your browser could not save this choice.";
    };
  }
  refresh();
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  if (!id) return;

  function count(action: string) {
    if (loaded && read()) gtag("event", action);
  }
  function click(event: MouseEvent) {
    if (event.type === "auxclick" && event.button !== 1) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link) return;
    if (link.protocol === "rhino:") count("install_click");
    else if (link.origin === "https://visose.com")
      count(visoseEvents.get(link.dataset.visose ?? "") ?? "visose_click");
    else if (link.hasAttribute("data-support")) count("buy_me_a_coffee_click");
    else if (link.closest("#downloads") && /\.yak$/i.test(link.pathname))
      count("yak_download_click");
  }
  document.addEventListener("click", click);
  document.addEventListener("auxclick", click);

  let timer: number | undefined;
  document.addEventListener("input", ({ target }) => {
    if (!(target instanceof HTMLInputElement) || !target.matches("#tools input[type=search]"))
      return;
    window.clearTimeout(timer);
    if (!loaded || !read()) return;
    timer = window.setTimeout(() => {
      if (document.querySelector("[data-empty-search]")) count("search_no_results");
    }, 1000);
  });
}
