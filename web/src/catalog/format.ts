export function packageCount(total: number) {
  return total.toLocaleString("en-US") + (total === 1 ? " package" : " packages");
}

export function cardDescription(description: string, limit = 180) {
  // Prefer a complete sentence when a long description would be cut mid-thought.
  if (description.length <= limit) return description;
  const intro = description.slice(0, limit);
  const end = intro.indexOf(". ", 32);
  if (end >= 0) return intro.slice(0, end + 1);
  const word = intro.lastIndexOf(" ");
  const excerpt = word >= limit / 2 ? intro.slice(0, word) : intro;
  return excerpt.replace(/[\s,;:…]+$/, "") + "…";
}

export function packagePath(id: string) {
  return "/packages/" + encodeURIComponent(id) + "/";
}

export function publisherPath(id: number) {
  return "/publishers/" + id + "/";
}

export function badgePath(id: string) {
  return "/badges/" + encodeURIComponent(id) + ".svg";
}

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function formatDate(date: string | number) {
  return dateFormat.format(new Date(date));
}

export function isNewPackage(addedAt: number, asOf: number) {
  const age = asOf - addedAt;
  return age >= 0 && age < 30 * 86_400_000;
}

export function relativeDate(date: number, now: string) {
  const today = Date.parse(now.slice(0, 10));
  const days = Math.ceil((today - date) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return days + " days ago";
  return formatDate(date);
}

export function installUrl(id: string) {
  return "rhino://package/search?name=" + encodeURIComponent(id);
}
