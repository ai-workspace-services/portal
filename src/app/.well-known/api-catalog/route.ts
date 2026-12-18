import { resolveCanonicalOrigin, resolveHostProfile } from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

const LINKSET_CONTENT_TYPE =
  'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"; charset=utf-8';

function resolveRequestHost(request: Request): string | null {
  return request.headers.get("x-forwarded-host") ?? request.headers.get("host");
}

function buildHeaders(request: Request): Headers {
  const profile = resolveHostProfile(resolveRequestHost(request));
  const headers = new Headers({
    "Content-Type": LINKSET_CONTENT_TYPE,
    "Cache-Control": "public, max-age=300",
    "Access-Control-Allow-Origin": "*",
    Vary: "Host",
  });

  if (profile === "console" || profile === "internal") {
    headers.set("X-Robots-Tag", "noindex");
  }

  return headers;
}

function buildLinksetPayload(origin: string) {
  return {
    linkset: [
      {
        anchor: origin,
        "service-doc": [{ href: `${origin}/docs`, type: "text/html" }],
        describedby: [{ href: `${origin}/llms.txt`, type: "text/plain" }],
        authenticate: [{ href: `${origin}/auth.md`, type: "text/markdown" }],
        status: [
          {
            href: "https://accounts.svc.plus/healthz",
            type: "application/json",
          },
        ],
        "service-meta": [
          {
            href: `${origin}/.well-known/agent.json`,
            type: "application/json",
          },
          {
            href: `${origin}/.well-known/mcp/server-card.json`,
            type: "application/json",
          },
        ],
      },
    ],
  };
}

export async function GET(request: Request): Promise<Response> {
  const origin = resolveCanonicalOrigin(resolveRequestHost(request));
  const payload = buildLinksetPayload(origin);

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: buildHeaders(request),
  });
}

export async function HEAD(request: Request): Promise<Response> {
  return new Response(null, {
    status: 200,
    headers: buildHeaders(request),
  });
}
