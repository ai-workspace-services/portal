import { resolveCanonicalOrigin, resolveHostProfile } from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

const ACCOUNTS_ORIGIN = "https://accounts.svc.plus";

function resolveRequestHost(request: Request): string | null {
  return request.headers.get("x-forwarded-host") ?? request.headers.get("host");
}

function buildHeaders(request: Request): Headers {
  const profile = resolveHostProfile(resolveRequestHost(request));
  const headers = new Headers({
    "Content-Type": "text/markdown; charset=utf-8",
    "Cache-Control": "public, max-age=300",
    "Access-Control-Allow-Origin": "*",
    Vary: "Host",
    "Content-Signal": "search=yes, ai-train=no, ai-input=yes",
  });

  if (profile === "console" || profile === "internal") {
    headers.set("X-Robots-Tag", "noindex");
  }

  return headers;
}

function buildAuthMarkdown(origin: string): string {
  return `# Auth.md — Authentication & Access Guide

## Overview

- **Base URL**: ${origin}
- **Identity Provider**: ${ACCOUNTS_ORIGIN}
- **API Catalog**: ${origin}/.well-known/api-catalog

This document outlines the public discovery endpoints, authentication boundaries, and crawler etiquette for automated clients and agents interacting with ${origin}.

## OAuth 2.0 & OIDC Discovery Endpoints

- **OAuth 2.0 Authorization Server Metadata**: ${origin}/.well-known/oauth-authorization-server
- **OpenID Connect Discovery**: ${origin}/.well-known/openid-configuration
- **OAuth 2.0 Protected Resource Metadata**: ${origin}/.well-known/oauth-protected-resource
- **JSON Web Key Set (JWKS)**: ${ACCOUNTS_ORIGIN}/.well-known/jwks.json

## Access Surface

### Public Read-Only Surface (No Authentication Required)

- \`/\` — Landing and product overview pages
- \`/products/*\` — Public product documentation and pricing pages
- \`/docs/*\` — Public technical documentation
- \`/llms.txt\` — Machine-readable site summary for LLM clients
- \`/.well-known/*\` — Standard service, OAuth/OIDC, and agent readiness metadata

### Authenticated Surface (\`Authorization: Bearer <token>\`)

- \`/panel/*\` — Authenticated user console and workspace routes
- \`/api/*\` — Application and account APIs requiring a valid bearer token issued by ${ACCOUNTS_ORIGIN}

Authenticated requests must include a bearer access token in the \`Authorization\` header:

\`\`\`http
Authorization: Bearer <token>
\`\`\`

## Rate Limits & Crawler Etiquette

- Respect \`${origin}/robots.txt\` and \`Content-Signal: search=yes, ai-train=no, ai-input=yes\`.
- Cache metadata responses according to \`Cache-Control\` (\`max-age=300\`) and avoid unnecessary polling.
- Do not issue unauthenticated requests to private surfaces (\`/panel/*\`, \`/api/*\`, \`/admin/*\`, \`/internal/*\`).
- **No Credentials or Secrets**: This document and endpoint never publish or issue API keys, client secrets, session cookies, or static credentials. Obtain short-lived tokens only via standard OAuth 2.0 / OIDC flows against ${ACCOUNTS_ORIGIN}.
`;
}

export async function GET(request: Request): Promise<Response> {
  const origin = resolveCanonicalOrigin(resolveRequestHost(request));
  const body = buildAuthMarkdown(origin);

  return new Response(body, {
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
