// Never derive canonical URLs from an incoming Host header.
export function publicOrigin() {
  const value = process.env.AUTH_SITE_URL;
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === "https:" && url.origin === value) return value;
}
