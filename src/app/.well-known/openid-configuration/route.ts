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
    issuer: ACCOUNTS_ISSUER,
    authorization_endpoint: `${ACCOUNTS_ISSUER}/oauth/authorize`,
    token_endpoint: `${ACCOUNTS_ISSUER}/oauth/token`,
    userinfo_endpoint: `${ACCOUNTS_ISSUER}/oauth/userinfo`,
    jwks_uri: `${ACCOUNTS_ISSUER}/.well-known/jwks.json`,
    registration_endpoint: `${ACCOUNTS_ISSUER}/oauth/register`,
    scopes_supported: ["openid", "profile", "email", "offline_access"],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256", "ES256"],
    claims_supported: ["sub", "iss", "aud", "exp", "iat", "email", "name"],
    service_documentation: `${origin}/auth.md`,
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
