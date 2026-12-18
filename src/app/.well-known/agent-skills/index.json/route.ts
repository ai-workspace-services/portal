import { BRAND_ORIGIN, resolveCanonicalOrigin } from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

const RESPONSE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=300",
  "Access-Control-Allow-Origin": "*",
  Vary: "Host",
} as const;

const SKILLS_REPOSITORY =
  "https://github.com/ai-workspace-lab/xworkspace-core-skills";

const CORE_SKILLS = [
  {
    id: "multi-domain-seo-geo-ai-bot-governance",
    name: "Multi-Domain SEO, GEO, and AI Bot Governance",
    description:
      "Multi-domain canonical host policy, search engine visibility, GEO structure, and AI crawler governance specification.",
  },
  {
    id: "paid-ads-platform-onboarding",
    name: "Paid Ads Platform Onboarding",
    description:
      "Multi-platform paid ads onboarding, UTM tracking isolation, and conversion tracking verification playbook.",
  },
  {
    id: "geo-seo-audit",
    name: "GEO & SEO Audit",
    description:
      "Generative engine optimization (GEO) and technical SEO audit guidelines for public web properties.",
  },
  {
    id: "cloudflare-agent-readiness",
    name: "Cloudflare Agent Readiness",
    description:
      "Standards for public AI agent discovery endpoints, machine-readable catalogs, and HTTP interoperability on Cloudflare.",
  },
  {
    id: "store-and-startup-homepage-spec",
    name: "Store and Startup Homepage Spec",
    description:
      "Homepage structure, product messaging, and conversion readiness specification for startup storefronts.",
  },
  {
    id: "gitops-canonical-resource-delivery",
    name: "GitOps Canonical Resource Delivery",
    description:
      "GitOps single-source-of-truth declaration and canonical multi-cloud resource delivery specification.",
  },
  {
    id: "network-dns-tls-edge-management",
    name: "Network, DNS, and TLS Edge Management",
    description:
      "DNS, TLS certificate automation, edge reverse proxy routing, cutover validation, and rollback governance.",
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
      url: `${SKILLS_REPOSITORY}/blob/main/skills/${skill.id}/SKILL.md`,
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
