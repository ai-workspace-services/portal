import {
  resolveCanonicalOrigin,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

const RESPONSE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=300",
  "Access-Control-Allow-Origin": "*",
  Vary: "Host",
} as const;

export async function GET(request: Request): Promise<Response> {
  const rawHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = resolveCanonicalOrigin(rawHost);
  const profile = resolveHostProfile(rawHost);

  const payload = {
    serverInfo: {
      name: profile === "svc-plus" ? "svc-plus-mcp" : "xworktech-mcp",
      version: "1.0.0",
    },
    protocolVersion: "2025-03-26",
    transport: {
      type: "streamable-http",
      endpoint: `${origin}/api/mcp`,
    },
    documentationUrl: `${origin}/llms.txt`,
    authentication: {
      required: true,
      type: "oauth2",
      discoveryUrl: `${origin}/.well-known/oauth-protected-resource`,
      guideUrl: `${origin}/auth.md`,
    },
    capabilities: {
      tools: true,
      resources: true,
      prompts: false,
    },
    discovery: {
      apiCatalog: `${origin}/.well-known/api-catalog`,
      agentCard: `${origin}/.well-known/agent.json`,
      skillsIndex: `${origin}/.well-known/agent-skills/index.json`,
    },
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: RESPONSE_HEADERS,
  });
}

export async function HEAD(): Promise<Response> {
  return new Response(null, {
    status: 200,
    headers: RESPONSE_HEADERS,
  });
}
