import { resolveCanonicalOrigin, resolveHostProfile } from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

function buildResponse(request: Request, includeBody: boolean): Response {
  const hostHeader =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = resolveCanonicalOrigin(hostHeader);
  const profile = resolveHostProfile(hostHeader);

  const headers = new Headers({
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
    "Access-Control-Allow-Origin": "*",
    Vary: "Host",
  });

  if (profile === "console" || profile === "internal") {
    headers.set("X-Robots-Tag", "noindex");
  }

  if (!includeBody) {
    return new Response(null, { status: 200, headers });
  }

  const body = [
    "Contact: mailto:security@xworktech.com",
    "Expires: 2027-12-31T23:59:59.000Z",
    "Preferred-Languages: en, zh",
    `Canonical: ${origin}/.well-known/security.txt`,
    `Policy: ${origin}/privacy`,
    "",
  ].join("\n");

  return new Response(body, { status: 200, headers });
}

export async function GET(request: Request): Promise<Response> {
  return buildResponse(request, true);
}

export async function HEAD(request: Request): Promise<Response> {
  return buildResponse(request, false);
}
