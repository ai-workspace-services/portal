import { ROBOTS_CONTENT_SIGNAL, renderRobotsTxt } from "@/lib/robotsPolicy";
import { normalizeHost, resolveHostProfile } from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

function resolveRequestHost(request: Request): string | null {
  return request.headers.get("x-forwarded-host") ?? request.headers.get("host");
}

function buildHeaders(rawHost: string | null): Headers {
  const profile = resolveHostProfile(normalizeHost(rawHost));
  const headers = new Headers({
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control":
      "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    Vary: "Host",
  });

  if (
    profile === "brand" ||
    profile === "svc-plus" ||
    profile === "xconnect"
  ) {
    headers.set("Content-Signal", ROBOTS_CONTENT_SIGNAL);
  }

  if (profile === "internal") {
    headers.set("X-Robots-Tag", "noindex");
  }

  return headers;
}

export async function GET(request: Request): Promise<Response> {
  const rawHost = resolveRequestHost(request);
  const body = renderRobotsTxt(rawHost);

  return new Response(body, {
    status: 200,
    headers: buildHeaders(rawHost),
  });
}

export async function HEAD(request: Request): Promise<Response> {
  const rawHost = resolveRequestHost(request);

  return new Response(null, {
    status: 200,
    headers: buildHeaders(rawHost),
  });
}
