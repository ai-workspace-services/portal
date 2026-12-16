import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { SESSION_COOKIE_NAME } from "./lib/authGateway";
import { CONSOLE_ORIGIN, isConsolePath } from "./lib/consoleNavigation";
import { normalizeHost } from "./lib/seoHostPolicy";

import { XCONNECT_HOST } from "./lib/xconnect-site";

const MARKETING_HOSTS = new Set(["xworktech.com", "www.xworktech.com"]);

const NOINDEX_PATH_PREFIXES = [
  "/panel",
  "/admin",
  "/login",
  "/register",
  "/referrals",
  "/internal",
] as const;

function isNoindexPath(pathname: string): boolean {
  return NOINDEX_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function applyNoindexHeader(
  response: NextResponse,
  pathname: string,
): NextResponse {
  if (isNoindexPath(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

function isWorkspacePath(pathname: string): boolean {
  return (
    pathname === "/ai-workspace" ||
    pathname.startsWith("/ai-workspace/") ||
    pathname === "/xworkmate" ||
    pathname.startsWith("/xworkmate/")
  );
}

function isProtectedPath(pathname: string): boolean {
  return (
    pathname === "/panel" ||
    pathname.startsWith("/panel/") ||
    pathname === "/referrals" ||
    pathname.startsWith("/referrals/") ||
    isWorkspacePath(pathname)
  );
}

function buildRedirectTarget(request: NextRequest): string {
  const query = request.nextUrl.search;
  return `${request.nextUrl.pathname}${query}`;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const host = normalizeHost(
    request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      request.nextUrl.hostname,
  );
  if (host === XCONNECT_HOST && pathname === "/") {
    const target = request.nextUrl.clone();
    target.pathname = "/products/xconnect";
    return NextResponse.rewrite(target);
  }

  if (
    CONSOLE_ORIGIN &&
    MARKETING_HOSTS.has(request.nextUrl.hostname) &&
    isConsolePath(pathname)
  ) {
    const target = new URL(`${CONSOLE_ORIGIN}${pathname}`);
    target.search = request.nextUrl.search;
    return applyNoindexHeader(NextResponse.redirect(target), pathname);
  }

  if (!isProtectedPath(pathname)) {
    return isNoindexPath(pathname)
      ? applyNoindexHeader(NextResponse.next(), pathname)
      : undefined;
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (token) {
    return isNoindexPath(pathname)
      ? applyNoindexHeader(NextResponse.next(), pathname)
      : undefined;
  }

  const loginUrl = new URL("/login", request.url);
  const redirect = buildRedirectTarget(request);
  if (redirect && redirect !== "/login") {
    loginUrl.searchParams.set("redirect", redirect);
  }

  return applyNoindexHeader(NextResponse.redirect(loginUrl), pathname);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:css|gif|ico|jpg|jpeg|js|map|png|svg|txt|webp|woff|woff2|xml)$).*)",
  ],
};
