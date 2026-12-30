import "server-only";
export function siteOrigin(request: Request) {
  const dev = process.env.NODE_ENV === "development";
  const host = request.headers.get("host") ?? "";
  const local = dev && /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host);
  const raw = process.env.AUTH_SITE_URL || (local ? "http://" + host : "");
  const url = new URL(raw);
  if (
    url.origin !== raw ||
    url.username ||
    url.password ||
    !(
      url.protocol === "https:" ||
      (dev &&
        ["localhost", "127.0.0.1"].includes(url.hostname) &&
        url.protocol === "http:")
    )
  )
    throw Error("Invalid AUTH_SITE_URL");
  return url.origin;
}
