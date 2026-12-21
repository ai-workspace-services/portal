import { safeAuthDestination } from "./auth-navigation";
import { normalizeReferralCode } from "./referral-code";
import {
  BRAND_ORIGIN,
  CONSOLE_HOST,
  CONSOLE_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_HOST,
} from "./seoHostPolicy";

const campaignKeys = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
];

export function publicEntry(host: string, path: string): URL | undefined {
  if (path === "/login/" || path === "/register/") path = path.slice(0, -1);
  // Keep this policy aligned with frontend-router and the VPS Nginx map.
  if (
    host === new URL(SVC_PLUS_ORIGIN).hostname &&
    !path
      .split("/")
      .some((part) =>
        /^(?:api|auth|login|register|oauth|callback|webhook|return|\.well-known|_edge|_next|assets|static)$/i.test(
          part,
        ),
      ) &&
    (!/\.[^/]+$/.test(path) || /\.(?:zh|en)$/.test(path)) &&
    /^\/(?:about|company|contact|privacy|terms|support|products|prices|pricing|referral|download|docs|blogs|blog|ebooks|services|xworkmate-suite|xcloudflow|xscopehub|xconnect|global-mesh|cloud_iac|github)(?:\/|$)/.test(
      path,
    )
  )
    return new URL(BRAND_ORIGIN);
  if (path === "/") {
    if (host === new URL(SVC_PLUS_ORIGIN).hostname)
      return new URL(BRAND_ORIGIN);
    if (host === CONSOLE_HOST) return new URL("/panel", CONSOLE_ORIGIN);
  }
  if (
    host !== "xworktech.com" &&
    host !== "www.xworktech.com" &&
    host !== XCONNECT_HOST
  )
    return;
  if (
    path !== "/login" &&
    path !== "/register" &&
    !/^\/panel(?:\/[\w-]+)*\/?$/.test(path)
  )
    return;
  if (/\/(?:api|callback|webhook|return)(?:\/|$)/i.test(path)) return;
  return new URL(path, CONSOLE_ORIGIN);
}

export function copyEntryQuery(target: URL, query: URLSearchParams) {
  for (const key of campaignKeys) {
    const value = query.get(key);
    if (value && value.length <= 128) target.searchParams.set(key, value);
  }
  if (target.origin !== CONSOLE_ORIGIN) return;
  copyIntent(target.searchParams, query);
  if (target.pathname !== "/login" && target.pathname !== "/register") return;

  const register = target.pathname === "/register";
  const ref = normalizeReferralCode(
    query.get("ref") ?? (register ? query.get("code") : null),
  );
  if (ref) target.searchParams.set("ref", ref);
  const primary = register ? "returnTo" : "redirect";
  const destination = safeAuthDestination(
    query.get(primary) ??
      query.get(register ? "redirect" : "returnTo") ??
      query.get("next"),
  );
  if (!destination) return;
  const local = new URL(destination, CONSOLE_ORIGIN);
  // Never copy nested credentials, encoded separators or secondary redirects.
  if (!/^\/[\w.-]*(?:\/[\w.-]+)*\/?$/.test(local.pathname)) return;
  const intent = new URLSearchParams();
  copyIntent(intent, local.searchParams);
  target.searchParams.set(
    primary,
    local.pathname + (intent.size ? "?" + intent : ""),
  );
}

function copyIntent(target: URLSearchParams, query: URLSearchParams) {
  for (const key of ["tab", "view", "intent", "product", "plan", "entry"]) {
    const value = query.get(key);
    if (value && /^[a-zA-Z0-9_-]{1,64}$/.test(value)) target.set(key, value);
  }
}
