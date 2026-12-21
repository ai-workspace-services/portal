import {
  BRAND_ORIGIN,
  resolveCanonicalOrigin,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

export const AGENT_DISCOVERY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=300",
  "Access-Control-Allow-Origin": "*",
  Vary: "Host",
} as const;

export function buildA2AAgentCard(rawHost: string | null) {
  const origin = resolveCanonicalOrigin(rawHost);
  const profile = resolveHostProfile(rawHost);

  const name =
    profile === "svc-plus"
      ? "SVC Plus Platform Agent Interface"
      : profile === "xconnect"
        ? "XConnect Product Agent Interface"
        : profile === "xworkmate"
          ? "XWorkmate Product Agent Interface"
          : profile === "xconnect-zero"
            ? "XConnect Zero Product Agent Interface"
            : profile === "open-platform"
              ? "Open Platform Agent Interface"
              : "XWork Technologies Agent Interface";

  const description =
    profile === "svc-plus"
      ? "Public agent discovery card for the SVC Plus platform, providing product catalog discovery, documentation lookup, and authentication status guidance."
      : profile === "xconnect"
        ? "Public agent discovery card for XConnect, providing product discovery, documentation lookup, and authentication status guidance."
        : profile === "xworkmate"
          ? "Public agent discovery card for XWorkmate, providing AI workspace discovery, documentation lookup, and authentication status guidance."
          : profile === "xconnect-zero"
            ? "Public agent discovery card for XConnect Zero, providing zero-trust overlay discovery, documentation lookup, and authentication status guidance."
            : profile === "open-platform"
              ? "Public agent discovery card for Open Platform, providing self-managed infrastructure discovery, documentation lookup, and authentication status guidance."
              : "Public agent discovery card for XWork Technologies LLC, providing product and platform catalog discovery, documentation lookup, and authentication status guidance.";

  return {
    name,
    description,
    url: origin,
    version: "1.0.0",
    documentationUrl: `${origin}/llms.txt`,
    supportedInterfaces: [
      {
        url: origin,
        protocolBinding: "HTTP+JSON",
      },
    ],
    provider: {
      organization: "XWork Technologies LLC",
      url: BRAND_ORIGIN,
    },
    capabilities: {
      streaming: false,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
    authentication: {
      schemes: ["Bearer"],
      credentials: `${origin}/auth.md`,
    },
    defaultInputModes: ["text/plain", "text/markdown"],
    defaultOutputModes: ["text/plain", "text/markdown", "application/json"],
    skills: [
      {
        id: "catalog-discovery",
        name: "Public Catalog Discovery",
        description:
          "Discover public products, APIs, MCP server endpoints, and machine-readable service metadata.",
        tags: ["discovery", "catalog", "api", "mcp"],
        examples: [
          "Discover available APIs and MCP endpoints",
          "Inspect the public API catalog and agent skills index",
        ],
      },
      {
        id: "docs-lookup",
        name: "Documentation Lookup",
        description:
          "Retrieve public platform documentation, architecture references, and LLM-ready site summaries.",
        tags: ["documentation", "guides", "llms-txt"],
        examples: [
          "Read the machine-readable documentation index at /llms.txt",
          "Look up public product and platform integration guides",
        ],
      },
      {
        id: "auth-discovery",
        name: "Authentication Discovery",
        description:
          "Inspect OAuth 2.0 protected resource metadata and Bearer token authentication instructions.",
        tags: ["authentication", "oauth2", "bearer", "status"],
        examples: [
          "Read Bearer authentication requirements at /auth.md",
          "Resolve OAuth protected resource discovery metadata",
        ],
      },
    ],
  };
}

export function createAgentCardGetResponse(request: Request): Response {
  const rawHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const payload = buildA2AAgentCard(rawHost);

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: AGENT_DISCOVERY_HEADERS,
  });
}

export function createAgentCardHeadResponse(): Response {
  return new Response(null, {
    status: 200,
    headers: AGENT_DISCOVERY_HEADERS,
  });
}
