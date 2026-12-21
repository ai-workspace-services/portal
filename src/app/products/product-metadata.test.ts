// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock, getProductMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
  getProductMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("@/lib/docsServiceClient", () => ({
  getProduct: getProductMock,
}));

vi.mock("@/app/globals.css", () => ({}));

import { generateMetadata as generateLayoutMetadata } from "../layout";
import { generateMetadata as generateSlugProductMetadata } from "./[slug]/page";
import { generateMetadata as generateOpenPlatformMetadata } from "./open-platform/page";
import { generateMetadata as generateXWorkmateMetadata } from "./xworkmate/page";
import { publicProductRoutes } from "@/data/content/public-discovery";
import { buildJsonLdGraph } from "@/lib/seoJsonLd";
import type { SiteHostProfile } from "@/lib/seoHostPolicy";

function mockRequestHeaders(values: Record<string, string>) {
  const normalized = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]),
  );
  headersMock.mockResolvedValue({
    get: (name: string) => normalized[name.toLowerCase()] ?? null,
  });
}

describe("product subdomain metadata and dynamic product SEO", () => {
  beforeEach(() => {
    headersMock.mockReset();
    getProductMock.mockReset();
    getProductMock.mockResolvedValue(null);
  });

  it("includes /products/xconnect-zero in publicProductRoutes", () => {
    expect(publicProductRoutes).toContain("/products/xconnect-zero");
    expect(new Set(publicProductRoutes).size).toBe(publicProductRoutes.length);
  });

  it.each([
    { host: "xconnect.svc.plus", origin: "https://xconnect.svc.plus" },
    { host: "xworkmate.svc.plus", origin: "https://xworkmate.svc.plus" },
    {
      host: "xconnect-zero.svc.plus",
      origin: "https://xconnect-zero.svc.plus",
    },
    {
      host: "openplatform.svc.plus",
      origin: "https://openplatform.svc.plus",
    },
  ])(
    "sets index, follow and self metadataBase in RootLayout on $host",
    async ({ host, origin }) => {
      mockRequestHeaders({ host });

      const metadata = await generateLayoutMetadata();

      expect(new URL(String(metadata.metadataBase)).origin).toBe(origin);
      expect(metadata.robots).toMatchObject({
        index: true,
        follow: true,
      });
    },
  );

  it.each([
    {
      profile: "xconnect" as SiteHostProfile,
      origin: "https://xconnect.svc.plus",
      productType: "SoftwareApplication",
    },
    {
      profile: "xworkmate" as SiteHostProfile,
      origin: "https://xworkmate.svc.plus",
      productType: "SoftwareApplication",
    },
    {
      profile: "xconnect-zero" as SiteHostProfile,
      origin: "https://xconnect-zero.svc.plus",
      productType: "SoftwareApplication",
    },
    {
      profile: "open-platform" as SiteHostProfile,
      origin: "https://openplatform.svc.plus",
      productType: "SoftwareSourceCode",
    },
  ])(
    "emits WebSite, Organization, and $productType JSON-LD for $profile",
    ({ profile, origin, productType }) => {
      const graph = buildJsonLdGraph(profile, origin);
      const types = graph.map((node) => node["@type"]);

      expect(types).toContain("WebSite");
      expect(types).toContain("Organization");
      expect(types).toContain(productType);
      const website = graph.find((node) => node["@type"] === "WebSite");
      expect(website?.url).toBe(origin);
      const productNode = graph.find((node) => node["@type"] === productType);
      expect(productNode?.url).toBe(origin);
    },
  );

  it("keeps console and unknown internal svc.plus hosts noindex", async () => {
    for (const host of ["console.svc.plus", "account.svc.plus"]) {
      mockRequestHeaders({ host });
      const metadata = await generateLayoutMetadata();
      expect(metadata.robots).toEqual({ index: false, follow: false });
    }
  });

  it("generates host-aware metadata for /products/xconnect-zero via [slug]", async () => {
    mockRequestHeaders({ host: "xconnect-zero.svc.plus" });
    const subdomainMeta = await generateSlugProductMetadata({
      params: Promise.resolve({ slug: "xconnect-zero" }),
    });
    expect(subdomainMeta.title).toContain("XConnect Zero");
    expect(subdomainMeta.description).toContain("WireGuard");
    expect(subdomainMeta.alternates?.canonical).toBe(
      "https://xconnect-zero.svc.plus",
    );
    expect(subdomainMeta.openGraph?.url).toBe("https://xconnect-zero.svc.plus");

    mockRequestHeaders({ host: "xworktech.com" });
    const brandMeta = await generateSlugProductMetadata({
      params: Promise.resolve({ slug: "xconnect-zero" }),
    });
    expect(brandMeta.alternates?.canonical).toBe(
      "https://xworktech.com/products/xconnect-zero",
    );
    expect(brandMeta.openGraph?.url).toBe(
      "https://xworktech.com/products/xconnect-zero",
    );

    const missingMeta = await generateSlugProductMetadata({
      params: Promise.resolve({ slug: "does-not-exist" }),
    });
    expect(missingMeta).toEqual({});
  });

  it("generates host-aware canonical metadata for XWorkmate and Open Platform", async () => {
    mockRequestHeaders({ host: "xworkmate.svc.plus" });
    const xworkmateSubdomain = await generateXWorkmateMetadata();
    expect(xworkmateSubdomain.alternates?.canonical).toBe(
      "https://xworkmate.svc.plus",
    );
    expect(xworkmateSubdomain.openGraph?.url).toBe(
      "https://xworkmate.svc.plus",
    );

    mockRequestHeaders({ host: "xworktech.com" });
    const xworkmateBrand = await generateXWorkmateMetadata();
    expect(xworkmateBrand.alternates?.canonical).toBe(
      "https://xworktech.com/products/xworkmate",
    );

    mockRequestHeaders({ host: "openplatform.svc.plus" });
    const openPlatformSubdomain = await generateOpenPlatformMetadata();
    expect(openPlatformSubdomain.alternates?.canonical).toBe(
      "https://openplatform.svc.plus",
    );
    expect(openPlatformSubdomain.openGraph?.url).toBe(
      "https://openplatform.svc.plus",
    );

    mockRequestHeaders({ host: "xworktech.com" });
    const openPlatformBrand = await generateOpenPlatformMetadata();
    expect(openPlatformBrand.alternates?.canonical).toBe(
      "https://xworktech.com/products/open-platform",
    );
  });
});
