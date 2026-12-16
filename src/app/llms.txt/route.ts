import { NextResponse, type NextRequest } from "next/server";

import { publicDiscovery } from "@/data/content/public-discovery";
import { COMPANY_LEGAL_NAME, COMPANY_SUPPORT_EMAIL } from "@/lib/company";
import {
  BRAND_ORIGIN,
  CONSOLE_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";
import { loadHostPublicCatalog } from "@/server/publicHostCatalog";

export const dynamic = "force-dynamic";

const ROUTE_LABELS: Record<string, string> = {
  "/": "Home",
  "/products": "Products",
  "/docs": "Docs",
  "/blogs": "Articles",
  "/prices": "Pricing",
  "/download": "Downloads",
  "/about": "About",
  "/company": "Company",
  "/contact": "Contact",
  "/support": "Support",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/ebooks": "E-books",
  "/referral": "Referral",
  "/products/xconnect/referral": "XConnect Referral",
};

function labelForRoute(origin: string, url: string): string {
  const path = url.startsWith(origin) ? url.slice(origin.length) || "/" : url;
  if (ROUTE_LABELS[path]) {
    return ROUTE_LABELS[path];
  }
  const product = publicDiscovery.products.find(
    (item) => `/products/${item.slug}` === path,
  );
  if (product) {
    return product.name.en;
  }
  return path;
}

function renderBrandLlms(
  sitemapUrls: string[],
  docUrls: string[],
): string {
  const docUrlSet = new Set(docUrls);
  const resourceMap = new Map(
    publicDiscovery.resources.map((item) => [
      `${BRAND_ORIGIN}${item.href}`,
      item.label.en,
    ]),
  );

  const productsSection = publicDiscovery.products
    .map((product) => {
      const base = `${BRAND_ORIGIN}/products/${product.slug}`;
      const extra =
        product.slug === "xconnect"
          ? ` · [Referral](${BRAND_ORIGIN}/products/xconnect/referral)`
          : "";
      return `- [${product.name.en}](${base}.en.md): ${product.description.en}\n  - [${publicDiscovery.labels.officialPage.en}](${base}) · [中文](${base}.md)${extra}`;
    })
    .join("\n");

  const staticPageUrls = sitemapUrls.filter((url) => !docUrlSet.has(url));
  const resourceUrls = [
    ...new Set([...staticPageUrls, `${BRAND_ORIGIN}/blogs`]),
  ];

  const resourcesSection = resourceUrls
    .map((url) => {
      const label = resourceMap.get(url) ?? labelForRoute(BRAND_ORIGIN, url);
      const link = `- [${label}](${url})`;
      if (url === `${BRAND_ORIGIN}/docs` || url === `${BRAND_ORIGIN}/blogs`) {
        return `${link} · [Markdown index](${url}/llms.txt)`;
      }
      return link;
    })
    .join("\n");

  const docsSection =
    docUrls.length > 0
      ? `\n## Documentation\n\n${docUrls.map((url) => `- [${labelForRoute(BRAND_ORIGIN, url)}](${url})`).join("\n")}\n`
      : "";

  return [
    `# ${COMPANY_LEGAL_NAME}`,
    "",
    `> ${publicDiscovery.companyDescription}`,
    "",
    `Website: ${BRAND_ORIGIN}`,
    `Support: ${COMPANY_SUPPORT_EMAIL}`,
    `Sitemap: ${BRAND_ORIGIN}/sitemap.xml`,
    `Docs Sitemap: ${BRAND_ORIGIN}/docs/sitemap.xml`,
    "",
    `## ${publicDiscovery.labels.products.en}`,
    "",
    productsSection,
    "",
    `## ${publicDiscovery.labels.publicResources.en}`,
    "",
    resourcesSection,
    docsSection.trimEnd(),
    "",
    `## ${publicDiscovery.labels.availabilityPricing.en}`,
    "",
    publicDiscovery.availability.en,
    "",
    publicDiscovery.pricing.en,
    "",
  ]
    .filter((line, index, arr) => !(line === "" && arr[index - 1] === ""))
    .join("\n");
}

function renderSvcPlusLlms(sitemapUrls: string[]): string {
  const routesSection = sitemapUrls
    .map((url) => `- [${labelForRoute(SVC_PLUS_ORIGIN, url)}](${url})`)
    .join("\n");

  return [
    "# SVC Plus",
    "",
    `> Foundational cloud-native platform service operated by ${COMPANY_LEGAL_NAME} for AI workspaces, global connectivity, and self-managed infrastructure.`,
    "",
    `Website: ${SVC_PLUS_ORIGIN}`,
    `Operator: ${COMPANY_LEGAL_NAME}`,
    `Support: ${COMPANY_SUPPORT_EMAIL}`,
    `Sitemap: ${SVC_PLUS_ORIGIN}/sitemap.xml`,
    "",
    "## Public routes",
    "",
    routesSection,
    "",
    `## ${publicDiscovery.labels.availabilityPricing.en}`,
    "",
    publicDiscovery.availability.en,
    "",
    publicDiscovery.pricing.en,
    "",
  ].join("\n");
}

function renderXConnectLlms(sitemapUrls: string[]): string {
  const routesSection = sitemapUrls
    .map((url) => `- [${labelForRoute(XCONNECT_ORIGIN, url)}](${url})`)
    .join("\n");

  return [
    "# XConnect",
    "",
    `> XConnect is an open-source AI connectivity accelerator operated by ${COMPANY_LEGAL_NAME} with real-time diagnostics, multi-platform clients, and self-hosted deployment support.`,
    "",
    `Website: ${XCONNECT_ORIGIN}`,
    `Support: ${COMPANY_SUPPORT_EMAIL}`,
    `Sitemap: ${XCONNECT_ORIGIN}/sitemap.xml`,
    "",
    "## Public routes",
    "",
    routesSection,
    "",
    "## Client platforms",
    "",
    `- Supported platforms: iOS, Android, macOS, Windows, Linux ([Download center](${XCONNECT_ORIGIN}/download) · [XConnect APP](${XCONNECT_ORIGIN}/download?product=xconnect))`,
    "",
    "## Self-hosted option",
    "",
    "- Single-VPS TCP 443 / Fluxgate self-hosted deployment is supported alongside managed access.",
    "",
  ].join("\n");
}

function renderConsoleLlms(consoleUrls: string[]): string {
  const contentSection = consoleUrls
    .map((url) => `- [${labelForRoute(CONSOLE_ORIGIN, url)}](${url})`)
    .join("\n");

  return [
    "# XWork / SVC Plus Web Console",
    "",
    `> Authenticated workspace console and technical knowledge feed for ${COMPANY_LEGAL_NAME} and SVC Plus.`,
    "",
    `Website: ${CONSOLE_ORIGIN}`,
    `Support: ${COMPANY_SUPPORT_EMAIL}`,
    `Sitemap: ${CONSOLE_ORIGIN}/blogs/sitemap.xml`,
    "",
    "## Public content",
    "",
    contentSection,
    "",
    "## Private & non-indexable routes",
    "",
    "- Authenticated console paths (`/panel/*`, `/admin/*`, `/api/*`, `/internal/*`, `/login`, `/register`, `/referrals/*`) are private and not publicly indexable.",
    "",
  ].join("\n");
}

function renderInternalLlms(): string {
  return [
    "# Private Internal Host",
    "",
    "> Internal service host. Public indexing is disabled.",
    "",
    "Authenticated and internal routes (`/panel/*`, `/admin/*`, `/api/*`, `/internal/*`) are private and disallowed for crawlers.",
    "",
  ].join("\n");
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host;
  const profile = resolveHostProfile(requestHost);
  const catalog = await loadHostPublicCatalog(profile, {
    includeConsoleDynamic: true,
  });

  if (profile === "internal") {
    return new NextResponse(renderInternalLlms(), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
        Vary: "Host, X-Forwarded-Host",
      },
    });
  }

  let body: string;
  if (profile === "xconnect") {
    body = renderXConnectLlms(catalog.sitemapEntries.map((entry) => entry.url));
  } else if (profile === "svc-plus") {
    body = renderSvcPlusLlms(catalog.sitemapEntries.map((entry) => entry.url));
  } else if (profile === "console") {
    body = renderConsoleLlms(catalog.consoleUrls);
  } else {
    body = renderBrandLlms(
      catalog.sitemapEntries.map((entry) => entry.url),
      catalog.docEntries.map((entry) => entry.url),
    );
  }

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=300",
      Vary: "Host, X-Forwarded-Host",
    },
  });
}
