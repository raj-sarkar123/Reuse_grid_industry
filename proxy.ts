import { mapOrigins } from "@/features/map/provider";
import { NextResponse, type NextRequest } from "next/server";
import {
  sessionClient,
  isSession,
  privateHeaders,
  validatedUser,
} from "@/lib/supabase/session";
import { destination, protectedPath } from "@/lib/security/redirects";
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const guarded = protectedPath(pathname);
  const entry = pathname === "/login" || pathname === "/signup";
  const changed = new NextResponse();
  let verified = false;
  const hadSession = request.cookies.getAll().some((c) => isSession(c.name));
  if (hadSession) {
    try {
      const client = sessionClient(
        () => request.cookies.getAll(),
        (name, value, options) => {
          request.cookies.set(name, value);
          changed.cookies.set(name, value, options);
        },
      );
      if (entry)
        verified = Boolean((await validatedUser(client))?.email_confirmed_at);
      else if (guarded)
        verified = Boolean(
          (await client.auth.getUser()).data.user?.email_confirmed_at,
        );
      else await client.auth.getClaims();
    } catch {
      verified = false;
    }
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' ${mapOrigins}${dev ? " ws: wss:" : ""}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; font-src 'self'`;
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const url = request.nextUrl.clone();
  let redirect = false;
  if (guarded && !verified) {
    url.pathname = "/login";
    url.search = "";
    if (hadSession) url.searchParams.set("status", "session");
    const query = new URLSearchParams(searchParams);
    query.delete("_rsc");
    url.searchParams.set(
      "next",
      destination(pathname + (query.size ? "?" + query : "")),
    );
    redirect = true;
  } else if (entry && verified) {
    const to = new URL(destination(searchParams.get("next")), url.origin);
    url.pathname = to.pathname;
    url.search = to.search;
    redirect = true;
  }
  const response = redirect
    ? NextResponse.redirect(url)
    : NextResponse.next({ request: { headers } });
  for (const item of changed.cookies.getAll()) response.cookies.set(item);
  response.headers.set("Content-Security-Policy", policy);
  for (const [key, value] of Object.entries(privateHeaders))
    response.headers.set(key, value);
  if (
    guarded ||
    /^\/(login|signup|verify-email|forgot-password|reset-password)(\/|$)/.test(
      pathname,
    )
  )
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/|api/|auth/callback|favicon.ico|icon.svg|industry/|revolta[.](?:webp|png)$|demo/|stitch/|robots.txt|sitemap.xml).*)",
  ],
};
