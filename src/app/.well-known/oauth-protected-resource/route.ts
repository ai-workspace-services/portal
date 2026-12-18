import { resolveCanonicalOrigin } from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

const ACCOUNTS_ISSUER = "https://accounts.svc.plus";

const RESPONSE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=300",
  "Access-Control-Allow-Origin": "*",
  Vary: "Host",
} as const;

export async function GET(request: Request): Promise<Response> {
  const origin = resolveCanonicalOrigin(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
  );

  const payload = {
    resource: origin,
    authorization_servers: [ACCOUNTS_ISSUER],
    jwks_uri: `${ACCOUNTS_ISSUER}/.well-known/jwks.json`,
    bearer_methods_supported: ["header"],
    scopes_supported: ["openid", "profile", "email"],
    resource_documentation: `${origin}/auth.md`,
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: RESPONSE_HEADERS,
  });
}

export async function HEAD(_request?: Request): Promise<Response> {
  return new Response(null, {
    status: 200,
    headers: RESPONSE_HEADERS,
  });
}
