import { NextRequest, NextResponse } from "next/server";
import { applySessionCookie, deriveMaxAgeFromExpires } from "@lib/authGateway";
import { safeAuthDestination } from "@/lib/auth-navigation";
import { getAccountServiceApiBaseUrl } from "@server/serviceConfig";
import {
  OAUTH_BROWSER_COOKIE,
  OAUTH_ENROLLMENT_COOKIE,
  oauthRequestOrigin,
  setOAuthCookie,
  startBrowserOAuth,
} from "@/server/account/browserOAuth";

const actions = new Set(["email_status", "send_email", "confirm_email"]);
const responseHeaders = { "Cache-Control": "no-store" };
const error = (status: number, reason: string) =>
  NextResponse.json(
    { success: false, error: reason },
    { status, headers: responseHeaders },
  );

export async function GET(request: NextRequest) {
  try {
    return await startBrowserOAuth(
      request,
      request.nextUrl.searchParams.get("provider") ?? "",
    );
  } catch {
    return error(502, "oauth_unavailable");
  }
}

export async function POST(request: NextRequest) {
  try {
    const origin = oauthRequestOrigin(request);
    const suppliedOrigin = request.headers.get("origin");
    if (suppliedOrigin && suppliedOrigin !== origin.origin) {
      return error(403, "invalid_origin");
    }
    const browserKey = request.cookies.get(OAUTH_BROWSER_COOKIE)?.value;
    const enrollment = request.cookies.get(OAUTH_ENROLLMENT_COOKIE)?.value;
    const payload = await request.json().catch(() => null);
    const { action, code, exchangeCode } = payload ?? {};
    if (action !== undefined) {
      if (typeof action !== "string" || !actions.has(action)) {
        return error(400, "invalid_request");
      }
      if (!enrollment) {
        return error(401, "oauth_enrollment_expired");
      }
      if (
        action === "confirm_email" &&
        (typeof code !== "string" || !/^\d{6}$/.test(code))
      ) {
        return error(400, "invalid_code");
      }
    } else if (
      typeof exchangeCode !== "string" ||
      !/^(?:bind_)?(?:web_)?[0-9a-f]{64}$/i.test(exchangeCode)
    ) {
      return error(400, "invalid_request");
    }

    const endpoint = new URL(
      `${getAccountServiceApiBaseUrl(origin.hostname)}/token/exchange`,
    );
    if (endpoint.origin === origin.origin) return error(502, "exchange_failed");
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": request.headers.get("accept-language") ?? "",
        ...(browserKey ? { "X-OAuth-Browser-Key": browserKey } : {}),
      },
      body: JSON.stringify(
        action
          ? {
              action,
              enrollment_token: enrollment,
              ...(action === "confirm_email" ? { code } : {}),
            }
          : { exchange_code: exchangeCode },
      ),
      cache: "no-store",
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return error(
        upstream.status,
        typeof data.error === "string" ? data.error : "exchange_failed",
      );
    }

    const secure = origin.protocol === "https:";
    if (data.requiresEmailBinding === true && typeof data.email === "string") {
      const response = NextResponse.json(
        {
          requiresEmailBinding: true,
          email: data.email,
          emailSent: data.emailSent === true,
        },
        { headers: responseHeaders },
      );
      if (!action) {
        if (
          typeof data.enrollmentToken !== "string" ||
          !/^[a-f0-9]{64}$/.test(data.enrollmentToken)
        ) {
          return error(502, "invalid_response");
        }
        setOAuthCookie(
          response,
          OAUTH_ENROLLMENT_COOKIE,
          data.enrollmentToken,
          secure,
          15 * 60,
        );
        setOAuthCookie(response, OAUTH_BROWSER_COOKIE, "", secure, 0);
      }
      return response;
    }
    if (action === "send_email" && data.emailSent === true) {
      return NextResponse.json(
        { emailSent: true },
        { headers: responseHeaders },
      );
    }
    const sessionToken =
      typeof data.token === "string"
        ? data.token.trim()
        : typeof data.access_token === "string"
          ? data.access_token.trim()
          : "";
    if (!sessionToken) {
      return error(502, "invalid_response");
    }
    const response = NextResponse.json(
      {
        success: true,
        redirectTo: safeAuthDestination(
          typeof data.redirectTo === "string" ? data.redirectTo : null,
        ),
      },
      { headers: responseHeaders },
    );
    applySessionCookie(
      response,
      sessionToken,
      typeof data.expires_in === "number"
        ? data.expires_in
        : deriveMaxAgeFromExpires(data.expiresAt),
      origin.hostname,
    );
    setOAuthCookie(response, OAUTH_BROWSER_COOKIE, "", secure, 0);
    setOAuthCookie(response, OAUTH_ENROLLMENT_COOKIE, "", secure, 0);
    return response;
  } catch {
    return error(502, "exchange_failed");
  }
}
