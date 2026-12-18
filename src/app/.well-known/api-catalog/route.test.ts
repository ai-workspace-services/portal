// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  BRAND_ORIGIN,
  CONSOLE_ORIGIN,
  SVC_PLUS_ORIGIN,
} from "@/lib/seoHostPolicy";
import * as apiCatalogRoute from "./route";
import * as authMdRoute from "../../auth.md/route";

describe("api-catalog & auth.md routes", () => {
  it("exports only Next.js route config and GET/HEAD handlers", () => {
    expect(Object.keys(apiCatalogRoute).sort()).toEqual([
      "GET",
      "HEAD",
      "dynamic",
    ]);
    expect(Object.keys(authMdRoute).sort()).toEqual([
      "GET",
      "HEAD",
      "dynamic",
    ]);
    expect(apiCatalogRoute.dynamic).toBe("force-dynamic");
    expect(authMdRoute.dynamic).toBe("force-dynamic");
  });

  describe("GET / HEAD /.well-known/api-catalog", () => {
    it.each([
      {
        label: "www.svc.plus",
        headers: { host: ["www", "svc", "plus"].join(".") },
        expectedOrigin: SVC_PLUS_ORIGIN,
        expectNoindex: false,
      },
      {
        label: "xworktech.com via x-forwarded-host",
        headers: {
          "x-forwarded-host": "xworktech.com:443, proxy.local",
          host: "proxy.local",
        },
        expectedOrigin: BRAND_ORIGIN,
        expectNoindex: false,
      },
      {
        label: "console.svc.plus",
        headers: { host: "console.svc.plus" },
        expectedOrigin: CONSOLE_ORIGIN,
        expectNoindex: true,
      },
    ])(
      "returns RFC 9727 linkset JSON for $label",
      async ({ headers, expectedOrigin, expectNoindex }) => {
        const getResponse = await apiCatalogRoute.GET(
          new Request(`${expectedOrigin}/.well-known/api-catalog`, { headers }),
        );

        expect(getResponse.status).toBe(200);
        expect(getResponse.headers.get("content-type")).toBe(
          'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"; charset=utf-8',
        );
        expect(getResponse.headers.get("cache-control")).toBe(
          "public, max-age=300",
        );
        expect(getResponse.headers.get("access-control-allow-origin")).toBe(
          "*",
        );
        expect(getResponse.headers.get("vary")).toBe("Host");
        expect(getResponse.headers.get("x-robots-tag")).toBe(
          expectNoindex ? "noindex" : null,
        );

        const body = await getResponse.json();
        expect(body).toEqual({
          linkset: [
            {
              anchor: expectedOrigin,
              "service-doc": [
                { href: `${expectedOrigin}/docs`, type: "text/html" },
              ],
              describedby: [
                { href: `${expectedOrigin}/llms.txt`, type: "text/plain" },
              ],
              authenticate: [
                { href: `${expectedOrigin}/auth.md`, type: "text/markdown" },
              ],
              status: [
                {
                  href: "https://accounts.svc.plus/healthz",
                  type: "application/json",
                },
              ],
              "service-meta": [
                {
                  href: `${expectedOrigin}/.well-known/agent.json`,
                  type: "application/json",
                },
                {
                  href: `${expectedOrigin}/.well-known/mcp/server-card.json`,
                  type: "application/json",
                },
              ],
            },
          ],
        });

        const headResponse = await apiCatalogRoute.HEAD(
          new Request(`${expectedOrigin}/.well-known/api-catalog`, {
            method: "HEAD",
            headers,
          }),
        );
        expect(headResponse.status).toBe(200);
        expect(headResponse.headers.get("content-type")).toBe(
          'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"; charset=utf-8',
        );
        expect(headResponse.headers.get("cache-control")).toBe(
          "public, max-age=300",
        );
        expect(headResponse.headers.get("access-control-allow-origin")).toBe(
          "*",
        );
        expect(headResponse.headers.get("vary")).toBe("Host");
        expect(await headResponse.text()).toBe("");
      },
    );
  });

  describe("GET / HEAD /auth.md", () => {
    it.each([
      {
        label: "www.svc.plus",
        headers: { host: ["www", "svc", "plus"].join(".") },
        expectedOrigin: SVC_PLUS_ORIGIN,
      },
      {
        label: "xworktech.com via x-forwarded-host",
        headers: {
          "x-forwarded-host": "xworktech.com:443, proxy.local",
          host: "proxy.local",
        },
        expectedOrigin: BRAND_ORIGIN,
      },
    ])(
      "returns host-aware Markdown documentation for $label",
      async ({ headers, expectedOrigin }) => {
        const getResponse = await authMdRoute.GET(
          new Request(`${expectedOrigin}/auth.md`, { headers }),
        );

        expect(getResponse.status).toBe(200);
        expect(getResponse.headers.get("content-type")).toBe(
          "text/markdown; charset=utf-8",
        );
        expect(getResponse.headers.get("cache-control")).toBe(
          "public, max-age=300",
        );
        expect(getResponse.headers.get("access-control-allow-origin")).toBe(
          "*",
        );
        expect(getResponse.headers.get("vary")).toBe("Host");
        expect(getResponse.headers.get("content-signal")).toBe(
          "search=yes, ai-train=no, ai-input=yes",
        );

        const markdown = await getResponse.text();
        expect(markdown).toContain("# Auth.md");
        expect(markdown).toContain("# Auth.md — Authentication & Access Guide");
        expect(markdown).toContain(
          `You are an agent interacting with ${expectedOrigin} (\`audience: ${expectedOrigin}\`)`,
        );
        expect(markdown).toContain("## Registration & Provisioning Flow");
        expect(markdown).toContain(
          "POST https://accounts.svc.plus/api/auth/register/send",
        );
        expect(markdown).toContain(
          "POST https://accounts.svc.plus/api/auth/register",
        );
        expect(markdown).toContain(
          "POST https://accounts.svc.plus/api/auth/login",
        );
        expect(markdown).toContain(
          "POST https://accounts.svc.plus/api/auth/token/exchange",
        );
        expect(markdown).toContain("## Supported Methods");
        expect(markdown).toContain("verified_email");
        expect(markdown).toContain("authorization_code");
        expect(markdown).toContain("S256");
        expect(markdown).toContain("## Credential Use & Access Surface");
        expect(markdown).toContain(expectedOrigin);
        expect(markdown).toContain("https://accounts.svc.plus");
        expect(markdown).toContain(
          `${expectedOrigin}/.well-known/oauth-authorization-server`,
        );
        expect(markdown).toContain(
          `${expectedOrigin}/.well-known/openid-configuration`,
        );
        expect(markdown).toContain(
          `${expectedOrigin}/.well-known/oauth-protected-resource`,
        );
        expect(markdown).toContain(
          "https://accounts.svc.plus/.well-known/jwks.json",
        );
        expect(markdown).toContain("/products/*");
        expect(markdown).toContain("/docs/*");
        expect(markdown).toContain("/llms.txt");
        expect(markdown).toContain("/.well-known/*");
        expect(markdown).toContain("/panel/*");
        expect(markdown).toContain("/api/*");
        expect(markdown).toContain("Authorization: Bearer <token>");
        expect(markdown).toContain("No Credentials or Secrets");

        const headResponse = await authMdRoute.HEAD(
          new Request(`${expectedOrigin}/auth.md`, {
            method: "HEAD",
            headers,
          }),
        );
        expect(headResponse.status).toBe(200);
        expect(headResponse.headers.get("content-type")).toBe(
          "text/markdown; charset=utf-8",
        );
        expect(headResponse.headers.get("content-signal")).toBe(
          "search=yes, ai-train=no, ai-input=yes",
        );
        expect(await headResponse.text()).toBe("");
      },
    );
  });
});
