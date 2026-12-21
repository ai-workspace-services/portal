import { describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("@/components/products/OpenPlatformSolutionView", () => ({
  default: () => <main>Open Platform solution</main>,
}));

import OpenPlatformPage, { generateMetadata } from "./page";

describe("Open Platform solution route metadata", () => {
  it("uses host-aware canonical URLs for brand and product subdomain", async () => {
    headersMock.mockResolvedValue({
      get: (name: string) =>
        name.toLowerCase() === "host" ? "xworktech.com" : null,
    });
    const brandMeta = await generateMetadata();
    expect(brandMeta.alternates?.canonical).toBe(
      "https://xworktech.com/products/open-platform",
    );

    headersMock.mockResolvedValue({
      get: (name: string) =>
        name.toLowerCase() === "host" ? "openplatform.svc.plus" : null,
    });
    const subdomainMeta = await generateMetadata();
    expect(subdomainMeta.alternates?.canonical).toBe(
      "https://openplatform.svc.plus",
    );

    expect(OpenPlatformPage()).toBeTruthy();
  });
});
