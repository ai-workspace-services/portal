// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
} from "@/lib/seoHostPolicy";

import * as agentCardRoute from "./agent.json/route";
import * as a2aAgentCardRoute from "./agent-card.json/route";
import * as skillsIndexRoute from "./agent-skills/index.json/route";
import * as mcpServerCardRoute from "./mcp/server-card.json/route";

function createRequest(
  path: string,
  method: "GET" | "HEAD" = "GET",
  headers: Record<string, string> = {},
): Request {
  return new Request(`${BRAND_ORIGIN}${path}`, {
    method,
    headers,
  });
}

function expectDiscoveryHeaders(response: Response): void {
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe(
    "application/json; charset=utf-8",
  );
  expect(response.headers.get("cache-control")).toBe("public, max-age=300");
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(response.headers.get("vary")).toBe("Host");
}

describe(".well-known agent discovery routes", () => {
  describe("route handler export contract", () => {
    it.each([
      ["agent.json", agentCardRoute],
      ["agent-card.json", a2aAgentCardRoute],
      ["agent-skills/index.json", skillsIndexRoute],
      ["mcp/server-card.json", mcpServerCardRoute],
    ])(
      "%s only exports dynamic, GET, and HEAD",
      (_label, routeModule) => {
        expect(Object.keys(routeModule).sort()).toEqual([
          "GET",
          "HEAD",
          "dynamic",
        ]);
        expect(routeModule.dynamic).toBe("force-dynamic");
      },
    );
  });

  describe("/.well-known/agent.json", () => {
    it("returns the brand A2A agent card on GET", async () => {
      const response = await agentCardRoute.GET(
        createRequest("/.well-known/agent.json", "GET", {
          host: "xworktech.com",
        }),
      );
      expectDiscoveryHeaders(response);

      const body = await response.json();
      expect(body).toMatchObject({
        name: "XWork Technologies Agent Interface",
        url: BRAND_ORIGIN,
        version: "1.0.0",
        documentationUrl: `${BRAND_ORIGIN}/llms.txt`,
        supportedInterfaces: [
          {
            url: BRAND_ORIGIN,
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
          credentials: `${BRAND_ORIGIN}/auth.md`,
        },
        defaultInputModes: ["text/plain", "text/markdown"],
        defaultOutputModes: [
          "text/plain",
          "text/markdown",
          "application/json",
        ],
      });
      expect(typeof body.description).toBe("string");
      expect(body.description.length).toBeGreaterThan(20);
      expect(body.skills.map((skill: { id: string }) => skill.id)).toEqual([
        "catalog-discovery",
        "docs-lookup",
        "auth-discovery",
      ]);
      for (const skill of body.skills) {
        expect(Array.isArray(skill.tags)).toBe(true);
        expect(skill.tags.length).toBeGreaterThan(0);
        expect(Array.isArray(skill.examples)).toBe(true);
        expect(skill.examples.length).toBeGreaterThan(0);
      }
    });

    it("resolves host-aware origin and name for svc.plus and xconnect", async () => {
      const svcResponse = await agentCardRoute.GET(
        createRequest("/.well-known/agent.json", "GET", {
          "x-forwarded-host": "svc.plus:443, proxy.local",
          host: "xworktech.com",
        }),
      );
      expectDiscoveryHeaders(svcResponse);
      const svcBody = await svcResponse.json();
      expect(svcBody.name).toBe("SVC Plus Platform Agent Interface");
      expect(svcBody.url).toBe(SVC_PLUS_ORIGIN);
      expect(svcBody.documentationUrl).toBe(`${SVC_PLUS_ORIGIN}/llms.txt`);
      expect(svcBody.authentication.credentials).toBe(
        `${SVC_PLUS_ORIGIN}/auth.md`,
      );
      expect(svcBody.provider.url).toBe(BRAND_ORIGIN);

      const xconnectResponse = await agentCardRoute.GET(
        createRequest("/.well-known/agent.json", "GET", {
          host: "xconnect.svc.plus",
        }),
      );
      expectDiscoveryHeaders(xconnectResponse);
      const xconnectBody = await xconnectResponse.json();
      expect(xconnectBody.name).toBe("XConnect Product Agent Interface");
      expect(xconnectBody.url).toBe(XCONNECT_ORIGIN);
    });

    it("supports HEAD with empty body and discovery headers", async () => {
      const response = await agentCardRoute.HEAD();
      expectDiscoveryHeaders(response);
      expect(await response.text()).toBe("");
    });
  });

  describe("/.well-known/agent-card.json", () => {
    it.each([
      {
        label: "brand origin",
        headers: { host: "xworktech.com" },
        expectedOrigin: BRAND_ORIGIN,
      },
      {
        label: "svc.plus via x-forwarded-host",
        headers: {
          "x-forwarded-host": "svc.plus:443, proxy.local",
          host: "xworktech.com",
        },
        expectedOrigin: SVC_PLUS_ORIGIN,
      },
      {
        label: "xconnect.svc.plus",
        headers: { host: "xconnect.svc.plus" },
        expectedOrigin: XCONNECT_ORIGIN,
      },
    ])(
      "returns identical A2A agent card payload to /.well-known/agent.json for $label",
      async ({ headers, expectedOrigin }) => {
        const legacyResponse = await agentCardRoute.GET(
          createRequest("/.well-known/agent.json", "GET", headers),
        );
        const cardResponse = await a2aAgentCardRoute.GET(
          createRequest("/.well-known/agent-card.json", "GET", headers),
        );

        expectDiscoveryHeaders(legacyResponse);
        expectDiscoveryHeaders(cardResponse);

        const legacyBody = await legacyResponse.json();
        const cardBody = await cardResponse.json();
        expect(cardBody).toEqual(legacyBody);
        expect(cardBody.supportedInterfaces).toEqual([
          {
            url: expectedOrigin,
            protocolBinding: "HTTP+JSON",
          },
        ]);
      },
    );

    it("supports HEAD with empty body and discovery headers", async () => {
      const response = await a2aAgentCardRoute.HEAD();
      expectDiscoveryHeaders(response);
      expect(await response.text()).toBe("");
    });
  });

  describe("/.well-known/agent-skills/index.json", () => {
    it("returns MIT open-source skills index for brand origin", async () => {
      const response = await skillsIndexRoute.GET(
        createRequest("/.well-known/agent-skills/index.json", "GET", {
          host: "xworktech.com",
        }),
      );
      expectDiscoveryHeaders(response);

      const body = await response.json();
      expect(body).toMatchObject({
        version: "1.0",
        provider: {
          organization: "XWork Technologies LLC",
          url: BRAND_ORIGIN,
        },
        repository: "https://github.com/shipyard-products/xworkspace-core-skills",
        license: "MIT",
        discoveryUrl: `${BRAND_ORIGIN}/.well-known/agent-skills/index.json`,
      });
      expect(body.skills.map((skill: { id: string }) => skill.id)).toEqual([
        "multi-domain-seo-geo-ai-bot-governance",
        "paid-ads-platform-onboarding",
        "geo-seo-audit",
        "web-agent-readiness",
        "store-and-startup-homepage-spec",
        "gitops-canonical-resource-delivery",
        "network-dns-tls-edge-management",
      ]);
      for (const skill of body.skills) {
        expect(skill.license).toBe("MIT");
        expect(skill.name).toBeTruthy();
        expect(skill.description).toBeTruthy();
        expect(skill.url).toMatch(
          new RegExp(
            `^https://github\\.com/shipyard-products/xworkspace-core-skills/blob/main/skills/.+/${skill.id}/SKILL\\.md$`,
          ),
        );
      }
    });

    it("uses SVC_PLUS_ORIGIN for discoveryUrl when requested via svc.plus host", async () => {
      const response = await skillsIndexRoute.GET(
        createRequest("/.well-known/agent-skills/index.json", "GET", {
          host: "www.svc.plus",
        }),
      );
      expectDiscoveryHeaders(response);
      const body = await response.json();
      expect(body.discoveryUrl).toBe(
        `${SVC_PLUS_ORIGIN}/.well-known/agent-skills/index.json`,
      );
      expect(body.provider.url).toBe(BRAND_ORIGIN);
    });

    it("supports HEAD with empty body and discovery headers", async () => {
      const response = await skillsIndexRoute.HEAD();
      expectDiscoveryHeaders(response);
      expect(await response.text()).toBe("");
    });
  });

  describe("/.well-known/mcp/server-card.json", () => {
    it("returns MCP server card for brand origin", async () => {
      const response = await mcpServerCardRoute.GET(
        createRequest("/.well-known/mcp/server-card.json", "GET", {
          host: "xworktech.com",
        }),
      );
      expectDiscoveryHeaders(response);

      const body = await response.json();
      expect(body).toEqual({
        serverInfo: {
          name: "xworktech-mcp",
          version: "1.0.0",
        },
        protocolVersion: "2025-03-26",
        transport: {
          type: "streamable-http",
          endpoint: `${BRAND_ORIGIN}/api/mcp`,
        },
        documentationUrl: `${BRAND_ORIGIN}/llms.txt`,
        authentication: {
          required: true,
          type: "oauth2",
          discoveryUrl: `${BRAND_ORIGIN}/.well-known/oauth-protected-resource`,
          guideUrl: `${BRAND_ORIGIN}/auth.md`,
        },
        capabilities: {
          tools: true,
          resources: true,
          prompts: false,
        },
        discovery: {
          apiCatalog: `${BRAND_ORIGIN}/.well-known/api-catalog`,
          agentCard: `${BRAND_ORIGIN}/.well-known/agent.json`,
          skillsIndex: `${BRAND_ORIGIN}/.well-known/agent-skills/index.json`,
        },
      });
    });

    it("returns host-aware MCP server card for svc.plus", async () => {
      const response = await mcpServerCardRoute.GET(
        createRequest("/.well-known/mcp/server-card.json", "GET", {
          "x-forwarded-host": "www.svc.plus",
        }),
      );
      expectDiscoveryHeaders(response);

      const body = await response.json();
      expect(body.serverInfo).toEqual({
        name: "svc-plus-mcp",
        version: "1.0.0",
      });
      expect(body.transport.endpoint).toBe(`${SVC_PLUS_ORIGIN}/api/mcp`);
      expect(body.documentationUrl).toBe(`${SVC_PLUS_ORIGIN}/llms.txt`);
      expect(body.authentication.discoveryUrl).toBe(
        `${SVC_PLUS_ORIGIN}/.well-known/oauth-protected-resource`,
      );
      expect(body.authentication.guideUrl).toBe(`${SVC_PLUS_ORIGIN}/auth.md`);
      expect(body.discovery).toEqual({
        apiCatalog: `${SVC_PLUS_ORIGIN}/.well-known/api-catalog`,
        agentCard: `${SVC_PLUS_ORIGIN}/.well-known/agent.json`,
        skillsIndex: `${SVC_PLUS_ORIGIN}/.well-known/agent-skills/index.json`,
      });
    });

    it("supports HEAD with empty body and discovery headers", async () => {
      const response = await mcpServerCardRoute.HEAD();
      expectDiscoveryHeaders(response);
      expect(await response.text()).toBe("");
    });
  });
});
