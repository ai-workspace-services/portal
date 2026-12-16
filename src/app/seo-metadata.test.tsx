import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("@/components/referrals/ReferralLanding", () => ({
  default: () => <main>Referral</main>,
}));
vi.mock("@/components/products/XConnectProductView", () => ({
  default: () => <main>XConnect</main>,
}));
vi.mock("@/components/products/XWorkmateProductView", () => ({
  default: () => <main>XWorkmate</main>,
}));
vi.mock("@/components/public/PublicPageShell", () => ({
  PublicPageShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  PublicPageIntro: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/download/DownloadCatalog", () => ({
  default: () => <div>DownloadCatalog</div>,
}));
vi.mock("@/components/download/XConnectDownloads", () => ({
  default: () => <div>XConnectDownloads</div>,
}));
vi.mock("@/lib/docsServiceClient", () => ({
  getDocCollections: vi.fn(async () => []),
  getDocPage: vi.fn(async () => null),
  getDocsHome: vi.fn(async () => null),
  getProduct: vi.fn(async () => null),
}));
vi.mock("@/app/docs/resources.server", () => ({
  getDocCollections: vi.fn(async () => [{ slug: "reference" }]),
}));

import { resolveRequestLanguageFromHeaders } from "@/server/contentLanguage";
import { buildBreadcrumbListJsonLd, serializeJsonLd } from "@/lib/seoBreadcrumbs";
import { generateMetadata as generateHomeMetadata } from "./page";
import ReferralPage, {
  generateMetadata as generateReferralMetadata,
} from "./referral/page";
import XConnectReferralPage, {
  generateMetadata as generateProductReferralMetadata,
} from "./products/xconnect/referral/page";
import XConnectPage, {
  generateMetadata as generateXConnectMetadata,
} from "./products/xconnect/page";
import XworkmatePage, {
  generateMetadata as generateXworkmateMetadata,
} from "./products/xworkmate/page";
import PricesLayout, {
  generateMetadata as generatePricesMetadata,
} from "./prices/layout";
import { generateMetadata as generateDownloadMetadata } from "./download/page";
import { generateMetadata as generateSupportMetadata } from "./support/page";
import { generateMetadata as generatePrivacyMetadata } from "./privacy/layout";
import { generateMetadata as generateTermsMetadata } from "./terms/layout";
import DocsHomePage from "./docs/page";

function mockHeaders(values: Record<string, string>) {
  const normalized = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]),
  );
  headersMock.mockResolvedValue({
    get: (name: string) => normalized[name.toLowerCase()] ?? null,
  });
}

describe("multi-host canonical, hreflang, dynamic lang, and BreadcrumbList JSON-LD", () => {
  beforeEach(() => {
    headersMock.mockReset();
  });

  it("outputs self-referencing canonical and hreflang on xconnect.svc.plus/referral and brand canonical on xworktech.com", async () => {
    mockHeaders({ host: "xconnect.svc.plus" });
    const xconnectMeta = await generateReferralMetadata();
    expect(xconnectMeta.alternates?.canonical).toBe(
      "https://xconnect.svc.plus/referral",
    );
    expect(xconnectMeta.openGraph?.url).toBe(
      "https://xconnect.svc.plus/referral",
    );
    expect(xconnectMeta.alternates?.languages).toEqual({
      zh: "https://xconnect.svc.plus/referral",
      en: "https://xconnect.svc.plus/referral",
      "x-default": "https://xconnect.svc.plus/referral",
    });

    const xconnectProductReferralMeta = await generateProductReferralMetadata();
    expect(xconnectProductReferralMeta.alternates?.canonical).toBe(
      "https://xconnect.svc.plus/referral",
    );

    mockHeaders({ host: "xworktech.com" });
    const brandReferralMeta = await generateProductReferralMetadata();
    expect(brandReferralMeta.alternates?.canonical).toBe(
      "https://xworktech.com/products/xconnect/referral",
    );
    expect(brandReferralMeta.openGraph?.url).toBe(
      "https://xworktech.com/products/xconnect/referral",
    );
    expect(brandReferralMeta.alternates?.languages).toEqual({
      zh: "https://xworktech.com/products/xconnect/referral",
      en: "https://xworktech.com/products/xconnect/referral",
      "x-default": "https://xworktech.com/products/xconnect/referral",
    });
  });

  it.each([
    ["xworktech.com", "https://xworktech.com"],
    ["www.svc.plus", "https://www.svc.plus"],
    ["xconnect.svc.plus", "https://xconnect.svc.plus"],
  ])(
    "resolves host-aware canonical, openGraph.url, and hreflang across public routes on %s",
    async (host, origin) => {
      mockHeaders({ host });

      const homeMeta = await generateHomeMetadata();
      expect(homeMeta.alternates?.canonical).toBe(origin);
      expect(homeMeta.alternates?.languages).toEqual({
        zh: origin,
        en: origin,
        "x-default": origin,
      });

      const pricesMeta = await generatePricesMetadata();
      expect(pricesMeta.alternates?.canonical).toBe(`${origin}/prices`);
      expect(pricesMeta.openGraph?.url).toBe(`${origin}/prices`);
      expect(pricesMeta.alternates?.languages).toEqual({
        zh: `${origin}/prices`,
        en: `${origin}/prices`,
        "x-default": `${origin}/prices`,
      });

      const supportMeta = await generateSupportMetadata();
      expect(supportMeta.alternates?.canonical).toBe(`${origin}/support`);
      expect(supportMeta.openGraph?.url).toBe(`${origin}/support`);

      const privacyMeta = await generatePrivacyMetadata();
      expect(privacyMeta.alternates?.canonical).toBe(`${origin}/privacy`);
      expect(privacyMeta.openGraph?.url).toBe(`${origin}/privacy`);

      const termsMeta = await generateTermsMetadata();
      expect(termsMeta.alternates?.canonical).toBe(`${origin}/terms`);
      expect(termsMeta.openGraph?.url).toBe(`${origin}/terms`);

      const downloadMeta = await generateDownloadMetadata({
        searchParams: Promise.resolve({}),
      });
      expect(downloadMeta.alternates?.canonical).toBe(`${origin}/download`);
      expect(downloadMeta.openGraph?.url).toBe(`${origin}/download`);
      expect(downloadMeta.alternates?.languages).toEqual({
        zh: `${origin}/download`,
        en: `${origin}/download`,
        "x-default": `${origin}/download`,
      });
    },
  );

  it("handles /download?product=xconnect deterministically on xconnect.svc.plus and xworktech.com", async () => {
    for (const host of ["xconnect.svc.plus", "xworktech.com"]) {
      mockHeaders({ host });
      const meta = await generateDownloadMetadata({
        searchParams: Promise.resolve({ product: "xconnect" }),
      });
      expect(meta.alternates?.canonical).toBe(
        "https://xconnect.svc.plus/download?product=xconnect",
      );
      expect(meta.openGraph?.url).toBe(
        "https://xconnect.svc.plus/download?product=xconnect",
      );
      expect(meta.alternates?.languages).toEqual({
        zh: "https://xconnect.svc.plus/download?product=xconnect",
        en: "https://xconnect.svc.plus/download?product=xconnect",
        "x-default": "https://xconnect.svc.plus/download?product=xconnect",
      });
    }
  });

  it("resolves request language from x-language, cookie, and accept-language with zh default", () => {
    const makeStore = (map: Record<string, string>) => ({
      get: (name: string) => map[name.toLowerCase()] ?? null,
    });

    expect(resolveRequestLanguageFromHeaders(makeStore({}))).toBe("zh");
    expect(
      resolveRequestLanguageFromHeaders(makeStore({ "x-language": "en" })),
    ).toBe("en");
    expect(
      resolveRequestLanguageFromHeaders(
        makeStore({ cookie: "foo=1; cloudnative-suite.language=en" }),
      ),
    ).toBe("en");
    expect(
      resolveRequestLanguageFromHeaders(
        makeStore({ "accept-language": "en-US,en;q=0.9,zh-CN;q=0.8" }),
      ),
    ).toBe("en");
    expect(
      resolveRequestLanguageFromHeaders(
        makeStore({ "accept-language": "zh-CN,zh;q=0.9,en;q=0.8" }),
      ),
    ).toBe("zh");
    expect(
      resolveRequestLanguageFromHeaders(
        makeStore({ "x-language": "zh", "accept-language": "en-US" }),
      ),
    ).toBe("zh");
  });

  it("emits valid Schema.org BreadcrumbList JSON-LD with XSS escaping and no duplicates", async () => {
    const escaped = serializeJsonLd(
      buildBreadcrumbListJsonLd(
        [
          { name: "Home", path: "/" },
          { name: "<script>alert(1)</script>", path: "/docs" },
        ],
        "https://xworktech.com",
      ),
    );
    expect(escaped).not.toContain("<script>");
    expect(escaped).toContain("\\u003cscript>");

    const xconnectTree = render(<XConnectPage />);
    const xconnectScripts = xconnectTree.container.querySelectorAll(
      'script[type="application/ld+json"]',
    );
    expect(xconnectScripts).toHaveLength(1);
    expect(JSON.parse(xconnectScripts[0].textContent!).itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://xworktech.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Products",
        item: "https://xworktech.com/products",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "XConnect",
        item: "https://xworktech.com/products/xconnect",
      },
    ]);

    const xworkmateMeta = await (() => {
      mockHeaders({ host: "xworktech.com" });
      return generateXworkmateMetadata();
    })();
    expect(xworkmateMeta.alternates?.canonical).toBe(
      "https://xworktech.com/products/xworkmate",
    );

    const xworkmateTree = render(<XworkmatePage />);
    expect(
      xworkmateTree.container.querySelectorAll(
        'script[type="application/ld+json"]',
      ),
    ).toHaveLength(1);

    mockHeaders({ host: "xconnect.svc.plus" });
    const pricesTree = render(
      await PricesLayout({ children: <div>PricesBody</div> }),
    );
    const pricesLd = JSON.parse(
      pricesTree.container.querySelector('script[type="application/ld+json"]')!
        .textContent!,
    );
    expect(pricesLd.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "XConnect",
        item: "https://xconnect.svc.plus/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Pricing",
        item: "https://xconnect.svc.plus/prices",
      },
    ]);

    mockHeaders({ host: "xconnect.svc.plus" });
    const referralTree = render(await ReferralPage());
    const referralLd = JSON.parse(
      referralTree.container.querySelector(
        'script[type="application/ld+json"]',
      )!.textContent!,
    );
    expect(referralLd.itemListElement[1].item).toBe(
      "https://xconnect.svc.plus/referral",
    );

    mockHeaders({ host: "xworktech.com" });
    const prodReferralTree = render(await XConnectReferralPage());
    const prodReferralLd = JSON.parse(
      prodReferralTree.container.querySelector(
        'script[type="application/ld+json"]',
      )!.textContent!,
    );
    expect(prodReferralLd.itemListElement).toHaveLength(4);

    const docsTree = render(await DocsHomePage());
    const docsScripts = docsTree.container.querySelectorAll(
      'script[type="application/ld+json"]',
    );
    expect(docsScripts).toHaveLength(1);
    expect(JSON.parse(docsScripts[0].textContent!).itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://xworktech.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Docs",
        item: "https://xworktech.com/docs",
      },
    ]);

    mockHeaders({ host: "xconnect.svc.plus" });
    const xcRootMeta = await generateXConnectMetadata();
    expect(xcRootMeta.alternates?.canonical).toBe("https://xconnect.svc.plus");
  });
});
