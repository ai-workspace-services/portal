// @vitest-environment node

import { describe, expect, it } from "vitest";
import * as routeModule from "./route";
import { GET, HEAD, dynamic } from "./route";

describe("/.well-known/security.txt", () => {
  it("exports only dynamic, GET, and HEAD", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(typeof GET).toBe("function");
    expect(typeof HEAD).toBe("function");
    expect(Object.keys(routeModule).sort()).toEqual(["GET", "HEAD", "dynamic"]);
  });

  it("returns RFC 9116 security.txt for www.svc.plus", async () => {
    const request = new Request("https://www.svc.plus/.well-known/security.txt", {
      headers: { host: "www.svc.plus" },
    });

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("vary")).toBe("Host");
    expect(response.headers.get("x-robots-tag")).toBeNull();

    const body = await response.text();
    expect(body).toContain("Contact: mailto:security@xworktech.com");
    expect(body).toContain("Expires: 2027-12-31T23:59:59.000Z");
    expect(body).toContain("Preferred-Languages: en, zh");
    expect(body).toContain("Canonical: https://www.svc.plus/.well-known/security.txt");
    expect(body).toContain("Policy: https://www.svc.plus/privacy");
  });

  it("resolves x-forwarded-host for xworktech.com", async () => {
    const request = new Request("http://127.0.0.1:3000/.well-known/security.txt", {
      headers: {
        host: "127.0.0.1:3000",
        "x-forwarded-host": "xworktech.com",
      },
    });

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-robots-tag")).toBeNull();

    const body = await response.text();
    expect(body).toContain("Canonical: https://xworktech.com/.well-known/security.txt");
    expect(body).toContain("Policy: https://xworktech.com/privacy");
  });

  it("sets X-Robots-Tag: noindex for console.svc.plus", async () => {
    const request = new Request("https://console.svc.plus/.well-known/security.txt", {
      headers: { host: "console.svc.plus" },
    });

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-robots-tag")).toBe("noindex");

    const body = await response.text();
    expect(body).toContain("Canonical: https://console.svc.plus/.well-known/security.txt");
    expect(body).toContain("Policy: https://console.svc.plus/privacy");
  });

  it("returns RFC 9116 security.txt for xconnect.svc.plus", async () => {
    const request = new Request("https://xconnect.svc.plus/.well-known/security.txt", {
      headers: { host: "xconnect.svc.plus" },
    });

    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-robots-tag")).toBeNull();

    const body = await response.text();
    expect(body).toContain("Canonical: https://xconnect.svc.plus/.well-known/security.txt");
    expect(body).toContain("Policy: https://xconnect.svc.plus/privacy");
  });

  it("supports HEAD requests with empty body and matching headers", async () => {
    const request = new Request("https://www.svc.plus/.well-known/security.txt", {
      method: "HEAD",
      headers: { host: "www.svc.plus" },
    });

    const response = await HEAD(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("vary")).toBe("Host");
    expect(await response.text()).toBe("");
  });
});
