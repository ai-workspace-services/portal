// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@server/serviceConfig", () => ({
  getDocsServiceBaseUrl: () => "http://web-saas-content.web-saas-prod.svc.cluster.local:80",
}));

vi.mock("@server/contentLanguage", () => ({
  getContentLanguage: vi.fn(async () => "zh"),
}));

describe("docsServiceClient getDocCollections", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("requests summary=1 by default to avoid >2MB Data Cache misses and huge RSC payloads", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([]), { status: 200 }),
    );
    const { getDocCollections } = await import("./docsServiceClient");
    await getDocCollections("zh");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://web-saas-content.web-saas-prod.svc.cluster.local:80/api/v1/docs/collections?lang=zh&summary=1",
    );
  });

  it("omits summary=1 only when explicitly disabled via { summary: false }", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([]), { status: 200 }),
    );
    const { getDocCollections } = await import("./docsServiceClient");
    await getDocCollections("en", { summary: false });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "http://web-saas-content.web-saas-prod.svc.cluster.local:80/api/v1/docs/collections?lang=en",
    );
  });
});
