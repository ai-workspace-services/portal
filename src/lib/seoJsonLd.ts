import {
  BRAND_ORIGIN,
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_ORIGIN,
  type SiteHostProfile,
} from "@/lib/seoHostPolicy";

export const DEFAULT_SITE_DESCRIPTION =
  "XWork Technologies LLC 提供三个开源产品与一套平台解决方案：XWorkmate（基于 DeepSeek Harness 的 AI 工作空间）、XConnect（跨端 AI 连接与诊断）、XConnect Zero（可自建零信任内网互联）及 Open Platform（开源基础设施与多云治理）。";

function buildOrganizationJsonLd(origin: string, includeId = true) {
  return {
    "@type": "Organization",
    ...(includeId ? { "@id": `${origin}#organization` } : {}),
    name: "XWork Technologies LLC",
    url: origin,
    logo: `${origin}/icons/cloudnative_32.png`,
    description: DEFAULT_SITE_DESCRIPTION,
    sameAs: [
      "https://github.com/shipyard-kit",
      "https://github.com/shipyard-products",
      "https://github.com/cloud-neutral-infra",
      "https://x.com/manbuzhe2026",
      "https://www.linkedin.com/in/haitaopan/",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      email: "support@xworktech.com",
      contactType: "customer support",
    },
  };
}

export function buildJsonLdGraph(profile: SiteHostProfile, siteUrl: string) {
  switch (profile) {
    case "brand":
      return [
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "WebSite",
          "@id": `${BRAND_ORIGIN}#website`,
          name: "XWork Technologies",
          url: BRAND_ORIGIN,
          description: DEFAULT_SITE_DESCRIPTION,
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        {
          "@type": "ItemList",
          "@id": `${BRAND_ORIGIN}#catalog`,
          name: "XWork Technologies Products & Open Platform",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              item: {
                "@type": "SoftwareApplication",
                name: "XWorkmate",
                url: `${BRAND_ORIGIN}/products/xworkmate`,
                applicationCategory: "BusinessApplication",
                operatingSystem: "macOS, Windows, Linux, iOS, Android, Web",
                offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
                description:
                  "Open-source DeepSeek Harness (DSH) AI workspace distribution with built-in XConnect-One remote connectivity plugin.",
              },
            },
            {
              "@type": "ListItem",
              position: 2,
              item: {
                "@type": "SoftwareApplication",
                name: "XConnect",
                url: `${BRAND_ORIGIN}/products/xconnect`,
                applicationCategory: "NetworkingApplication",
                operatingSystem: "macOS, Windows, Linux, iOS, Android",
                offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
                description:
                  "Open-source cross-platform AI connectivity and real-time link diagnostics client.",
              },
            },
            {
              "@type": "ListItem",
              position: 3,
              item: {
                "@type": "SoftwareApplication",
                name: "XConnect Zero",
                url: `${BRAND_ORIGIN}/products/xconnect-zero`,
                applicationCategory: "SecurityApplication",
                operatingSystem: "Linux, macOS, Docker, Windows",
                offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
                description:
                  "Self-hostable zero-trust overlay network built from XConnect-One and XConnect-Gateway over TLS 443.",
              },
            },
            {
              "@type": "ListItem",
              position: 4,
              item: {
                "@type": "SoftwareSourceCode",
                name: "Open Platform",
                url: `${BRAND_ORIGIN}/products/open-platform`,
                codeRepository:
                  "https://github.com/cloud-neutral-infra/platform-ops-toolkit",
                description:
                  "Self-managed open infrastructure and multi-cloud governance solution combining IaC, GitOps, Vault, and observability.",
              },
            },
          ],
        },
      ];

    case "svc-plus":
      return [
        {
          "@type": "WebSite",
          "@id": `${SVC_PLUS_ORIGIN}#website`,
          name: "SVC Plus",
          url: SVC_PLUS_ORIGIN,
          description: DEFAULT_SITE_DESCRIPTION,
          publisher: {
            "@type": "Organization",
            "@id": `${BRAND_ORIGIN}#organization`,
            name: "XWork Technologies LLC",
            url: BRAND_ORIGIN,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
      ];

    case "xconnect":
      return [
        {
          "@type": "WebSite",
          "@id": `${XCONNECT_ORIGIN}#website`,
          name: "XConnect",
          url: XCONNECT_ORIGIN,
          description: DEFAULT_SITE_DESCRIPTION,
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareApplication",
          name: "XConnect",
          url: XCONNECT_ORIGIN,
          applicationCategory: "NetworkingApplication",
          operatingSystem: "macOS, Windows, Linux, iOS, Android",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Open-source cross-platform AI connectivity client with real-time diagnostics and repair guidance.",
        },
      ];

    case "xworkmate":
      return [
        {
          "@type": "WebSite",
          "@id": `${XWORKMATE_ORIGIN}#website`,
          name: "XWorkmate",
          url: XWORKMATE_ORIGIN,
          description:
            "Open-source DeepSeek Harness (DSH) AI workspace distribution with built-in XConnect-One remote connectivity plugin.",
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareApplication",
          name: "XWorkmate",
          url: XWORKMATE_ORIGIN,
          applicationCategory: "BusinessApplication",
          operatingSystem: "macOS, Windows, Linux, iOS, Android, Web",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Open-source DeepSeek Harness (DSH) AI workspace distribution with built-in XConnect-One remote connectivity plugin.",
        },
      ];

    case "xconnect-zero":
      return [
        {
          "@type": "WebSite",
          "@id": `${XCONNECT_ZERO_ORIGIN}#website`,
          name: "XConnect Zero",
          url: XCONNECT_ZERO_ORIGIN,
          description:
            "Self-hostable zero-trust overlay network built from XConnect-One and XConnect-Gateway over TLS 443.",
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareApplication",
          name: "XConnect Zero",
          url: XCONNECT_ZERO_ORIGIN,
          applicationCategory: "SecurityApplication",
          operatingSystem: "Linux, macOS, Docker, Windows",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Self-hostable zero-trust overlay network built from XConnect-One and XConnect-Gateway over TLS 443.",
        },
      ];

    case "open-platform":
      return [
        {
          "@type": "WebSite",
          "@id": `${OPEN_PLATFORM_ORIGIN}#website`,
          name: "Open Platform",
          url: OPEN_PLATFORM_ORIGIN,
          description:
            "Self-managed open infrastructure and multi-cloud governance solution combining IaC, GitOps, Vault, and observability.",
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareSourceCode",
          name: "Open Platform",
          url: OPEN_PLATFORM_ORIGIN,
          codeRepository:
            "https://github.com/cloud-neutral-infra/platform-ops-toolkit",
          description:
            "Self-managed open infrastructure and multi-cloud governance solution combining IaC, GitOps, Vault, and observability.",
        },
      ];

    case "console":
    case "internal":
      return [
        buildOrganizationJsonLd(siteUrl, false),
        {
          "@type": "SoftwareApplication",
          name: "XWorkmate",
          applicationCategory: "BusinessApplication",
          operatingSystem: "macOS, Windows, Linux, Android, Web",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Unified AI workspace connecting models, autonomous agents, tools, and enterprise data.",
        },
        {
          "@type": "WebSite",
          name: "XWork Technologies",
          url: siteUrl,
          description: DEFAULT_SITE_DESCRIPTION,
        },
      ];
  }
}
