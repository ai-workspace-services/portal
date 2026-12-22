import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { safeAuthDestination } from "@/lib/auth-navigation";
import { SESSION_COOKIE_NAME } from "@lib/authGateway";
import { normalizeReferralCode } from "@/lib/referral-code";
import { resolveForwardedHost } from "@/server/account/requestHost";
import { getAccountServiceApiBaseUrl } from "@/server/serviceConfig";

export const OAUTH_BROWSER_COOKIE = "xc_oauth_browser";
export const OAUTH_ENROLLMENT_COOKIE = "xc_oauth_enrollment";
const authorizationHosts = {
  github: "github.com",
  google: "accounts.google.com",
  apple: "appleid.apple.com",
};
const cookiePath = "/api/auth/token/exchange";

export function oauthRequestOrigin(request: NextRequest): URL {
  const host = resolveForwardedHost(request)?.split(",")[0]?.trim();
  if (!host || !/^(?:[a-z0-9.-]+|\[[0-9a-f:]+\])(?::\d+)?$/i.test(host))
    throw new Error("invalid OAuth host");
  const local = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
  const proto =
    local && request.nextUrl.protocol === "http:" ? "http:" : "https:";
  return new URL(`${proto}//${host}`);
}

export function setOAuthCookie(
  response: NextResponse,
  name: string,
  value: string,
  secure: boolean,
  maxAge: number,
) {
  response.cookies.set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: cookiePath,
    maxAge,
  });
}

export async function startBrowserOAuth(
  request: NextRequest,
  provider: string,
) {
  if (provider !== "github" && provider !== "google" && provider !== "apple") {
    return NextResponse.json({ error: "provider_not_found" }, { status: 404 });
  }
  const origin = oauthRequestOrigin(request);
  const browserKey = Array.from(
    crypto.getRandomValues(new Uint8Array(32)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const target = new URL(
    `${getAccountServiceApiBaseUrl(origin.hostname)}/oauth/login/${provider}`,
  );
  if (target.origin === origin.origin) {
    return NextResponse.json({ error: "oauth_unavailable" }, { status: 502 });
  }
  target.searchParams.set("frontend_url", origin.origin);
  const destination = safeAuthDestination(
    request.nextUrl.searchParams.get("return_to"),
  );
  const referral = normalizeReferralCode(
    request.nextUrl.searchParams.get("ref"),
  );
  if (destination) target.searchParams.set("return_to", destination);
  if (referral) target.searchParams.set("ref", referral);

  // mode=link binds the provider identity to the signed-in account, so the
  // session must reach accounts; never forward it for ordinary logins.
  const linkMode = request.nextUrl.searchParams.get("mode") === "link";
  const headers: Record<string, string> = {
    "X-OAuth-Browser-Key": browserKey,
  };
  if (linkMode) {
    const session = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!session) {
      const login = new URL("/login", origin);
      login.searchParams.set("redirect", destination ?? "/panel");
      return NextResponse.redirect(login, {
        status: 307,
        headers: { "Cache-Control": "no-store" },
      });
    }
    target.searchParams.set("mode", "link");
    headers.Authorization = `Bearer ${session}`;
  }

  const upstream = await fetch(target, {
    headers,
    redirect: "manual",
    cache: "no-store",
  });
  const location = upstream.headers.get("location");
  if (upstream.status !== 307 || !location) {
    const retry = new URL("/login", origin);
    retry.searchParams.set("error", "oauth_unavailable");
    if (destination) retry.searchParams.set("redirect", destination);
    if (referral) retry.searchParams.set("ref", referral);
    return NextResponse.redirect(retry, {
      status: 307,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const authorization = new URL(location);
  if (
    authorization.protocol !== "https:" ||
    authorization.host !== authorizationHosts[provider] ||
    authorization.username ||
    authorization.password
  ) {
    return NextResponse.json({ error: "oauth_unavailable" }, { status: 502 });
  }
  const response = NextResponse.redirect(authorization, {
    status: 307,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  setOAuthCookie(
    response,
    OAUTH_BROWSER_COOKIE,
    browserKey,
    origin.protocol === "https:",
    15 * 60,
  );
  setOAuthCookie(
    response,
    OAUTH_ENROLLMENT_COOKIE,
    "",
    origin.protocol === "https:",
    0,
  );
  return response;
}
