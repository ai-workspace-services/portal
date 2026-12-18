// @vitest-environment node
import { describe, expect, it } from "vitest";

import { BRAND_ORIGIN, SVC_PLUS_ORIGIN } from "@/lib/seoHostPolicy";

import {
  GET as getAuthServer,
  HEAD as headAuthServer,
  dynamic as authServerDynamic,
} from "./oauth-authorization-server/route";
import {
  GET as getOpenIdConfig,
  HEAD as headOpenIdConfig,
  dynamic as openIdConfigDynamic,
} from "./openid-configuration/route";
import {
  GET as getProtectedResource,
  HEAD as headProtectedResource,
  dynamic as protectedResourceDynamic,
} from "./oauth-protected-resource/route";

function buildRequest(path: string, host: string, method = "GET"): Request {
  return new Request(`${BRAND_ORIGIN}${path}`, {
    method,
    headers: {
      host,
    },
  });
}

function buildForwardedRequest(
  path: string,
  forwardedHost: string,
  method = "GET",
): Request {
  return new Request(`${BRAND_ORIGIN}${path}`, {
    method,
    headers: {
      host: "127.0.0.1:3000",
      "x-forwarded-host": forwardedHost,
    },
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

describe(".well-known OAuth & OIDC discovery routes", () => {
  it("exports force-dynamic on all three routes", () => {
    expect(authServerDynamic).toBe("force-dynamic");
    expect(openIdConfigDynamic).toBe("force-dynamic");
    expect(protectedResourceDynamic).toBe("force-dynamic");
  });

  describe("/.well-known/oauth-authorization-server", () => {
    it.each([
      { host: "www.svc.plus", expectedOrigin: SVC_PLUS_ORIGIN },
      { host: "xworktech.com", expectedOrigin: BRAND_ORIGIN },
    ])(
      "returns RFC 8414 metadata for Host $host",
      async ({ host, expectedOrigin }) => {
        const response = await getAuthServer(
          buildRequest("/.well-known/oauth-authorization-server", host),
        );
        expectDiscoveryHeaders(response);

        const body = await response.json();
        expect(body).toEqual({
          issuer: "https://accounts.svc.plus",
          authorization_endpoint: "https://accounts.svc.plus/oauth/authorize",
          token_endpoint: "https://accounts.svc.plus/oauth/token",
          jwks_uri: "https://accounts.svc.plus/.well-known/jwks.json",
          registration_endpoint: "https://accounts.svc.plus/oauth/register",
          scopes_supported: ["openid", "profile", "email", "offline_access"],
          response_types_supported: ["code"],
          response_modes_supported: ["query"],
          grant_types_supported: ["authorization_code", "refresh_token"],
          code_challenge_methods_supported: ["S256"],
          token_endpoint_auth_methods_supported: [
            "none",
            "client_secret_post",
          ],
          service_documentation: `${expectedOrigin}/auth.md`,
        });
      },
    );

    it("prefers x-forwarded-host over host", async () => {
      const response = await getAuthServer(
        buildForwardedRequest(
          "/.well-known/oauth-authorization-server",
          "www.svc.plus",
        ),
      );
      expectDiscoveryHeaders(response);
      const body = await response.json();
      expect(body.service_documentation).toBe(`${SVC_PLUS_ORIGIN}/auth.md`);
    });

    it.each(["www.svc.plus", "xworktech.com"])(
      "supports HEAD for Host %s",
      async (host) => {
        const response = await headAuthServer(
          buildRequest("/.well-known/oauth-authorization-server", host, "HEAD"),
        );
        expectDiscoveryHeaders(response);
        expect(await response.text()).toBe("");
      },
    );
  });

  describe("/.well-known/openid-configuration", () => {
    it.each([
      { host: "www.svc.plus", expectedOrigin: SVC_PLUS_ORIGIN },
      { host: "xworktech.com", expectedOrigin: BRAND_ORIGIN },
    ])(
      "returns OIDC Discovery 1.0 metadata for Host $host",
      async ({ host, expectedOrigin }) => {
        const response = await getOpenIdConfig(
          buildRequest("/.well-known/openid-configuration", host),
        );
        expectDiscoveryHeaders(response);

        const body = await response.json();
        expect(body).toEqual({
          issuer: "https://accounts.svc.plus",
          authorization_endpoint: "https://accounts.svc.plus/oauth/authorize",
          token_endpoint: "https://accounts.svc.plus/oauth/token",
          userinfo_endpoint: "https://accounts.svc.plus/oauth/userinfo",
          jwks_uri: "https://accounts.svc.plus/.well-known/jwks.json",
          registration_endpoint: "https://accounts.svc.plus/oauth/register",
          scopes_supported: ["openid", "profile", "email", "offline_access"],
          response_types_supported: ["code"],
          response_modes_supported: ["query"],
          grant_types_supported: ["authorization_code", "refresh_token"],
          code_challenge_methods_supported: ["S256"],
          token_endpoint_auth_methods_supported: [
            "none",
            "client_secret_post",
          ],
          subject_types_supported: ["public"],
          id_token_signing_alg_values_supported: ["RS256", "ES256"],
          claims_supported: [
            "sub",
            "iss",
            "aud",
            "exp",
            "iat",
            "email",
            "name",
          ],
          service_documentation: `${expectedOrigin}/auth.md`,
        });
      },
    );

    it.each(["www.svc.plus", "xworktech.com"])(
      "supports HEAD for Host %s",
      async (host) => {
        const response = await headOpenIdConfig(
          buildRequest("/.well-known/openid-configuration", host, "HEAD"),
        );
        expectDiscoveryHeaders(response);
        expect(await response.text()).toBe("");
      },
    );
  });

  describe("/.well-known/oauth-protected-resource", () => {
    it.each([
      { host: "www.svc.plus", expectedOrigin: SVC_PLUS_ORIGIN },
      { host: "xworktech.com", expectedOrigin: BRAND_ORIGIN },
    ])(
      "returns RFC 9728 metadata for Host $host",
      async ({ host, expectedOrigin }) => {
        const response = await getProtectedResource(
          buildRequest("/.well-known/oauth-protected-resource", host),
        );
        expectDiscoveryHeaders(response);

        const body = await response.json();
        expect(body).toEqual({
          resource: expectedOrigin,
          authorization_servers: ["https://accounts.svc.plus"],
          jwks_uri: "https://accounts.svc.plus/.well-known/jwks.json",
          bearer_methods_supported: ["header"],
          scopes_supported: ["openid", "profile", "email"],
          resource_documentation: `${expectedOrigin}/auth.md`,
        });
      },
    );

    it.each(["www.svc.plus", "xworktech.com"])(
      "supports HEAD for Host %s",
      async (host) => {
        const response = await headProtectedResource(
          buildRequest("/.well-known/oauth-protected-resource", host, "HEAD"),
        );
        expectDiscoveryHeaders(response);
        expect(await response.text()).toBe("");
      },
    );
  });
});
