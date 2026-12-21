import { BRAND_ORIGIN, resolveCanonicalOrigin } from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

const RESPONSE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=300",
  "Access-Control-Allow-Origin": "*",
  Vary: "Host",
} as const;

const SKILLS_REPOSITORY =
  "https://github.com/shipyard-products/xworkspace-core-skills";

const CORE_SKILLS = [
  {
    id: "multi-domain-seo-geo-ai-bot-governance",
    name: "Multi-Domain SEO, GEO, and AI Bot Governance",
    description:
      "Multi-domain canonical host policy, search engine visibility, GEO structure, and AI crawler governance specification.",
    path: "skills/growth-web-seo-ads/multi-domain-seo-geo-ai-bot-governance/SKILL.md",
  },
  {
    id: "paid-ads-platform-onboarding",
    name: "Paid Ads Platform Onboarding",
    description:
      "Multi-platform paid ads onboarding, UTM tracking isolation, and conversion tracking verification playbook.",
    path: "skills/growth-web-seo-ads/paid-ads-platform-onboarding/SKILL.md",
  },
  {
    id: "geo-seo-audit",
    name: "GEO & SEO Audit",
    description:
      "Generative engine optimization (GEO) and technical SEO audit guidelines for public web properties.",
    path: "skills/growth-web-seo-ads/geo-seo-audit/SKILL.md",
  },
  {
    id: "web-agent-readiness",
    name: "Web Agent Readiness",
    description:
      "Vendor-neutral open web standards for AI agent readiness, markdown content negotiation, discovery headers, and HTTP interoperability.",
    path: "skills/growth-web-seo-ads/web-agent-readiness/SKILL.md",
  },
  {
    id: "store-and-startup-homepage-spec",
    name: "Store and Startup Homepage Spec",
    description:
      "Homepage structure, product messaging, and conversion readiness specification for startup storefronts.",
    path: "skills/engineering-standards/store-and-startup-homepage-spec/SKILL.md",
  },
  {
    id: "gitops-canonical-resource-delivery",
    name: "GitOps Canonical Resource Delivery",
    description:
      "GitOps single-source-of-truth declaration and canonical multi-cloud resource delivery specification.",
    path: "skills/engineering-standards/gitops-canonical-resource-delivery/SKILL.md",
  },
  {
    id: "network-dns-tls-edge-management",
    name: "Network, DNS, and TLS Edge Management",
    description:
      "DNS, TLS certificate automation, edge reverse proxy routing, cutover validation, and rollback governance.",
    path: "skills/operations-management/network-dns-tls-edge-management/SKILL.md",
  },
] as const;

export async function GET(request: Request): Promise<Response> {
  const rawHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = resolveCanonicalOrigin(rawHost);

  const payload = {
    version: "1.0",
    provider: {
      organization: "XWork Technologies LLC",
      url: BRAND_ORIGIN,
    },
    repository: SKILLS_REPOSITORY,
    license: "MIT",
    discoveryUrl: `${origin}/.well-known/agent-skills/index.json`,
    skills: CORE_SKILLS.map((skill) => ({
      id: skill.id,
      name: skill.name,
      description: skill.description,
      license: "MIT",
      url: `${SKILLS_REPOSITORY}/blob/main/${skill.path}`,
    })),
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: RESPONSE_HEADERS,
  });
}

export async function HEAD(): Promise<Response> {
  return new Response(null, {
    status: 200,
    headers: RESPONSE_HEADERS,
  });
}
