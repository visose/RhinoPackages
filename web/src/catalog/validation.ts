export function isPackageId(value: unknown): value is string {
  return (
    typeof value === "string" && /^[a-zA-Z0-9_.-]+$/.test(value) && value !== "." && value !== ".."
  );
}

export function isWebUrl(value: unknown): value is string {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return false;
  const url = URL.parse(value);
  if (!url || url.username || url.password) return false;
  for (const key of url.searchParams.keys()) {
    if (/^(token|access_token|api_?key|password|sig|signature|x-(amz|goog)-signature)$/i.test(key))
      return false;
  }
  return true;
}
