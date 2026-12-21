import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  appendVaryHeader,
  buildAgentDiscoveryLinkHeader,
  getRequestOrigin,
  isAgentMarkdownEligiblePath,
  prefersMarkdown,
} from "./lib/agentReadiness";
import { SESSION_COOKIE_NAME } from "./lib/authGateway";
import { CONSOLE_ORIGIN, isConsolePath } from "./lib/consoleNavigation";
import { copyEntryQuery, publicEntry } from "./lib/publicEntry";
import {
  OPEN_PLATFORM_HOST,
  XCONNECT_ZERO_HOST,
  XWORKMATE_HOST,
  normalizeHost,
} from "./lib/seoHostPolicy";
import { XCONNECT_HOST } from "./lib/xconnect-site";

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

function isEnglishRoute(pathname: string): boolean {
  return pathname === "/en" || pathname.startsWith("/en/");
}

function nextWithLocale(request: NextRequest, pathname: string): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-locale", isEnglishRoute(pathname) ? "en" : "zh-CN");
  return NextResponse.next({ request: { headers: requestHeaders } });
}

function buildRedirectTarget(request: NextRequest): string {
  const query = request.nextUrl.search;
  return `${request.nextUrl.pathname}${query}`;
}

function attachAgentDiscoveryHeaders(
  response: NextResponse,
  origin: string,
): NextResponse {
  appendVaryHeader(response.headers, "Accept");
  response.headers.append("Link", buildAgentDiscoveryLinkHeader(origin));
  return response;
}

function rewriteToAgentMarkdown(
  request: NextRequest,
  targetPath: string,
  origin: string,
): NextResponse {
  const target = request.nextUrl.clone();
  target.pathname = "/agent-markdown";
  target.search = "";
  target.searchParams.set("path", targetPath);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-agent-markdown-path", targetPath);
  return attachAgentDiscoveryHeaders(
    NextResponse.rewrite(target, { request: { headers: requestHeaders } }),
    origin,
  );
}

function buildLowercaseProductRedirectUrl(request: NextRequest): URL {
  const target = request.nextUrl.clone();
  target.pathname = request.nextUrl.pathname.toLowerCase();
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host")?.split(",")[0]?.trim();
  if (host) {
    const canonicalOrigin = getRequestOrigin(request);
    return new URL(`${target.pathname}${target.search}`, canonicalOrigin);
  }
  return target;
}

function temporaryRedirect(target: URL, pathname: string) {
  const response = NextResponse.redirect(target, 307);
  response.headers.set("Cache-Control", "private, no-store");
  return applyNoindexHeader(response, pathname);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rawHost =
    request.headers.get("x-forwarded-host")?.trim() ||
    request.headers.get("host")?.trim();
  const host = normalizeHost(rawHost) || request.nextUrl.hostname;
  const canNegotiateMarkdown =
    (request.method === "GET" || request.method === "HEAD") &&
    prefersMarkdown(request.headers.get("accept"));

  const productHostRoutes: Record<string, string> = {
    [XCONNECT_HOST]: "/products/xconnect",
    [XWORKMATE_HOST]: "/products/xworkmate",
    [XCONNECT_ZERO_HOST]: "/products/xconnect-zero",
    [OPEN_PLATFORM_HOST]: "/products/open-platform",
  };
  const productHomePath = productHostRoutes[host];

  if (productHomePath && pathname === "/") {
    const origin = getRequestOrigin(request);
    if (canNegotiateMarkdown) {
      return rewriteToAgentMarkdown(request, productHomePath, origin);
    }

    const target = request.nextUrl.clone();
    target.pathname = productHomePath;
    return attachAgentDiscoveryHeaders(NextResponse.rewrite(target), origin);
  }

  if (request.method === "GET" || request.method === "HEAD") {
    const target = publicEntry(host, pathname);
    if (target) {
      copyEntryQuery(target, request.nextUrl.searchParams);
      return temporaryRedirect(target, target.pathname);
    }

    if (/^\/products(?:\/|$)/i.test(pathname) && /[A-Z]/.test(pathname)) {
      return NextResponse.redirect(
        buildLowercaseProductRedirectUrl(request),
        301,
      );
    }

    // Keep the configured console boundary for existing non-entry routes.
    if (
      CONSOLE_ORIGIN &&
      (host === "xworktech.com" || host === "www.xworktech.com") &&
      isConsolePath(pathname) &&
      !/^\/panel(?:\/|$)/.test(pathname) &&
      !/\/(?:callback|webhook|api)(?:\/|$)/i.test(pathname)
    ) {
      const configured = new URL(pathname, CONSOLE_ORIGIN);
      configured.search = request.nextUrl.search;
      return temporaryRedirect(configured, pathname);
    }
  }

  if (!isProtectedPath(pathname)) {
    if (isNoindexPath(pathname)) {
      return applyNoindexHeader(nextWithLocale(request, pathname), pathname);
    }

    if (isAgentMarkdownEligiblePath(pathname)) {
      const origin = getRequestOrigin(request);
      if (canNegotiateMarkdown) {
        return rewriteToAgentMarkdown(request, pathname, origin);
      }

      return attachAgentDiscoveryHeaders(
        nextWithLocale(request, pathname),
        origin,
      );
    }

    if (isEnglishRoute(pathname)) {
      return nextWithLocale(request, pathname);
    }

    return undefined;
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

  return temporaryRedirect(loginUrl, pathname);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:css|gif|ico|jpg|jpeg|js|map|png|svg|txt|webp|woff|woff2|xml)$).*)",
  ],
};
