import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export function proxy(request: Parameters<typeof intl>[0]) {
  const res = intl(request);
  // Serve the default-language homepage at "/" without a redirect. Payment gateways and link
  // checkers reject a website whose address redirects. Other languages still redirect to /kn, /hi, /te.
  if (request.nextUrl.pathname === "/") {
    const to = res.headers.get("location");
    if (to && new URL(to, request.url).pathname === `/${routing.defaultLocale}`) {
      return NextResponse.rewrite(new URL(`/${routing.defaultLocale}${request.nextUrl.search}`, request.url));
    }
  }
  return res;
}

export const config = {
  // Everything except API routes, Next internals and files with an extension
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
