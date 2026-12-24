import {
  COMPANY_GITHUB_URL,
  COMPANY_LEGAL_NAME,
  COMPANY_SUPPORT_EMAIL,
  PRODUCT_SOURCES,
} from "./company";
import {
  BRAND_ORIGIN,
  CONSOLE_ORIGIN,
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_ORIGIN,
  resolveCanonicalOrigin,
  resolveHostProfile,
  type SiteHostProfile,
} from "./seoHostPolicy";

const EXCLUDED_PATH_PREFIXES = [
  "/api",
  "/_next",
  "/.well-known",
  "/agent-markdown",
  "/auth.md",
  "/panel",
  "/admin",
  "/login",
  "/register",
  "/referrals",
  "/internal",
  "/ai-workspace",
  "/xworkmate",
  "/email-verification",
  "/account-recovery",
  "/logout",
  "/dashboard",
] as const;

const EXCLUDED_FILE_EXTENSION_RE =
  /\.(?:avif|cjs|css|csv|eot|gif|gz|htm|html|ico|jpeg|jpg|js|json|map|md|mjs|pdf|png|svg|tar|ttf|txt|wasm|webp|woff|woff2|xml|yaml|yml|zip)$/i;

const ELIGIBLE_EXACT_PATHS = new Set([
  "/",
  "/en",
  "/prices",
  "/about",
  "/company",
  "/contact",
  "/support",
  "/privacy",
  "/terms",
  "/account-deletion",
]);

const ELIGIBLE_PREFIX_PATHS = [
  "/products",
  "/download",
  "/docs",
  "/blogs",
  "/ebooks",
  "/support",
] as const;

function matchesPathPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function normalizePathname(rawPath: string | null | undefined): string {
  const withoutQuery = (rawPath || "/").split(/[?#]/, 1)[0] || "/";
  const withLeadingSlash = withoutQuery.startsWith("/")
    ? withoutQuery
    : `/${withoutQuery}`;
  if (withLeadingSlash.length > 1) {
    return withLeadingSlash.replace(/\/+$/, "") || "/";
  }
  return "/";
}

/**
 * Resolves the canonical public origin for an incoming request from
 * `x-forwarded-host` or `host` headers.
 */
export function getRequestOrigin(request: {
  headers: { get(name: string): string | null };
}): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim() || null;
  return resolveCanonicalOrigin(host);
}

/**
 * Resolves the site host profile (`brand`, `svc-plus`, `xconnect`, `console`,
 * or `internal`) for an incoming request.
 */
export function getRequestHostProfile(request: {
  headers: { get(name: string): string | null };
}): SiteHostProfile {
  const forwardedHost = request.headers.get("x-forwarded-host")?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim() || null;
  return resolveHostProfile(host);
}

/**
 * Normalizes an internal rewrite path passed via `?path=` for `/agent-markdown`,
 * stripping traversal segments, backslashes, and control characters.
 */
export function normalizeAgentMarkdownPath(
  rawPath: string | null | undefined,
): string {
  const sanitized = (rawPath || "/")
    .replace(/[\x00-\x1f\x7f\\]/g, "")
    .trim()
    .split(/[?#]/, 1)[0];
  const segments = (sanitized || "/")
    .split("/")
    .filter(
      (segment) => segment.length > 0 && segment !== "." && segment !== "..",
    );
  return segments.length === 0 ? "/" : `/${segments.join("/")}`;
}

function parseAcceptQValue(params: string[]): number {
  for (const param of params) {
    const match = /^q\s*=\s*(.+)$/i.exec(param.trim());
    if (!match) {
      continue;
    }
    const rawValue = match[1].trim();
    if (!rawValue) {
      return 0;
    }
    const parsed = Number(rawValue);
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0;
  }
  return 1;
}

/**
 * Returns true only when `Accept` explicitly includes `text/markdown` with
 * `q > 0` and no HTML media type (`text/html`, `application/xhtml+xml`) has a
 * higher `q` value.
 */
export function prefersMarkdown(
  acceptHeader: string | null | undefined,
): boolean {
  if (!acceptHeader || !acceptHeader.trim()) {
    return false;
  }

  let hasMarkdown = false;
  let markdownQ = 0;
  let htmlQ = 0;

  for (const entry of acceptHeader.split(",")) {
    const segments = entry
      .split(";")
      .map((segment) => segment.trim())
      .filter(Boolean);
    if (segments.length === 0) {
      continue;
    }

    const mediaType = segments[0].toLowerCase();
    const q = parseAcceptQValue(segments.slice(1));

    if (mediaType === "text/markdown") {
      hasMarkdown = true;
      if (q > markdownQ) {
        markdownQ = q;
      }
    } else if (
      mediaType === "text/html" ||
      mediaType === "application/xhtml+xml"
    ) {
      if (q > htmlQ) {
        htmlQ = q;
      }
    }
  }

  return hasMarkdown && markdownQ > 0 && markdownQ >= htmlQ;
}

/**
 * Determines whether a pathname is a public page eligible for agent markdown
 * negotiation and RFC 8288 discovery Link headers.
 */
export function isAgentMarkdownEligiblePath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);

  if (
    EXCLUDED_PATH_PREFIXES.some((prefix) =>
      matchesPathPrefix(normalized, prefix),
    )
  ) {
    return false;
  }

  if (normalized !== "/" && EXCLUDED_FILE_EXTENSION_RE.test(normalized)) {
    return false;
  }

  if (ELIGIBLE_EXACT_PATHS.has(normalized)) {
    return true;
  }

  return ELIGIBLE_PREFIX_PATHS.some((prefix) =>
    matchesPathPrefix(normalized, prefix),
  );
}

/**
 * Builds the RFC 8288 `Link` header advertising agent discovery endpoints.
 */
export function buildAgentDiscoveryLinkHeader(_origin?: string): string {
  return [
    '</.well-known/api-catalog>; rel="api-catalog"',
    '</llms.txt>; rel="describedby"; type="text/plain"',
    '</auth.md>; rel="authenticate"; type="text/markdown"',
    '</.well-known/agent.json>; rel="service-meta"',
    '</.well-known/mcp/server-card.json>; rel="mcp-server"',
  ].join(", ");
}

/**
 * Appends a token to a `Vary` header value without creating duplicates.
 */
export function appendVaryHeader(headers: Headers, token: string): void {
  const existing = headers.get("Vary");
  if (!existing) {
    headers.set("Vary", token);
    return;
  }

  const existingTokens = existing
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (!existingTokens.includes(token.toLowerCase())) {
    headers.set("Vary", `${existing}, ${token}`);
  }
}

/**
 * Estimates approximate token count for `x-markdown-tokens` response header.
 */
export function estimateMarkdownTokens(markdown: string): number {
  return Math.max(1, Math.ceil(markdown.length / 4));
}

function getProfileSummary(profile: SiteHostProfile, origin: string): {
  siteName: string;
  siteHost: string;
  role: string;
} {
  switch (profile) {
    case "brand":
      return {
        siteName: `${COMPANY_LEGAL_NAME} (XWork)`,
        siteHost: new URL(BRAND_ORIGIN).host,
        role: "Official brand portal for AI workspace software, connectivity tools, documentation, and open infrastructure.",
      };
    case "svc-plus":
      return {
        siteName: "SVC Plus Core Platform",
        siteHost: new URL(SVC_PLUS_ORIGIN).host,
        role: "Core platform site for SVC Plus services, documentation, pricing, downloads, and developer resources.",
      };
    case "xconnect":
      return {
        siteName: "XConnect",
        siteHost: new URL(XCONNECT_ORIGIN).host,
        role: "Dedicated public landing portal for XConnect open-source global AI connectivity and diagnostics.",
      };
    case "xworkmate":
      return {
        siteName: "XWorkmate",
        siteHost: new URL(XWORKMATE_ORIGIN).host,
        role: "Dedicated public landing portal for XWorkmate — open-source DeepSeek Harness (DSH) AI workspace.",
      };
    case "xconnect-zero":
      return {
        siteName: "XConnect Zero",
        siteHost: new URL(XCONNECT_ZERO_ORIGIN).host,
        role: "Dedicated public landing portal for XConnect Zero — self-hostable zero-trust overlay network over TLS 443.",
      };
    case "open-platform":
      return {
        siteName: "Open Platform",
        siteHost: new URL(OPEN_PLATFORM_ORIGIN).host,
        role: "Dedicated public landing portal for Open Platform — self-managed open infrastructure and multi-cloud governance.",
      };
    case "console":
      return {
        siteName: "SVC Plus Console",
        siteHost: new URL(CONSOLE_ORIGIN).host,
        role: "Console and operational workspace entry surface.",
      };
    case "internal":
      return {
        siteName: "SVC Plus Internal Surface",
        siteHost: new URL(origin).host,
        role: "Internal environment portal surface.",
      };
  }
}

function formatSourceLinks(slug: string): string[] {
  const sources = PRODUCT_SOURCES[slug];
  if (!sources) {
    return [];
  }
  const lines: string[] = [];
  if (sources.repositories.length > 0) {
    lines.push("### Public Repositories");
    for (const repo of sources.repositories) {
      lines.push(`- [${repo.label}](${repo.href})`);
    }
  }
  if (sources.downloads.length > 0) {
    lines.push("", "### Release Artifacts");
    for (const item of sources.downloads) {
      lines.push(`- [${item.label}](${item.href})`);
    }
  }
  return lines;
}

function buildDiscoveryFooter(origin: string): string[] {
  return [
    "",
    "## Agent Discovery & Navigation",
    "",
    `- [llms.txt](${origin}/llms.txt)`,
    `- [Sitemap](${origin}/sitemap.xml)`,
    `- [API Catalog](${origin}/.well-known/api-catalog)`,
    `- [Authentication Guide](${origin}/auth.md)`,
    `- [Agent Metadata](${origin}/.well-known/agent.json)`,
    `- [MCP Server Card](${origin}/.well-known/mcp/server-card.json)`,
  ];
}

/**
 * Renders structured, host-aware Markdown for public pages requested via
 * `Accept: text/markdown` or `/agent-markdown`.
 */
export function buildPublicMarkdownDocument(
  origin: string,
  profile: SiteHostProfile,
  pathname: string,
): string {
  const cleanOrigin = origin.replace(/\/$/, "");
  const normalizedPath = normalizeAgentMarkdownPath(pathname);
  const canonicalUrl = `${cleanOrigin}${normalizedPath}`;
  const site = getProfileSummary(profile, cleanOrigin);

  const headerMeta = [
    `Canonical URL: ${canonicalUrl}`,
    `Site: ${site.siteName} (${site.siteHost})`,
    `Publisher: ${COMPANY_LEGAL_NAME}`,
    "",
  ];

  let body: string[];

  switch (normalizedPath) {
    case "/":
    case "/en":
      if (profile === "xconnect") {
        body = [
          `# ${site.siteName} — Open-Source Global AI Connectivity`,
          "",
          ...headerMeta,
          site.role,
          "",
          "XConnect is an open-source AI connectivity accelerator for users worldwide, supporting iOS, Android, macOS, Windows, and Linux with real-time diagnostics and repair guidance.",
          "",
          "## Key Capabilities",
          "",
          "- Multi-platform desktop and mobile clients (macOS, Windows, Linux, Android, iOS)",
          "- Real-time latency, packet loss, and link-status diagnostics",
          "- Open-source repositories and reproducible release artifacts on GitHub",
          "",
          ...formatSourceLinks("xconnect"),
          "",
          "## Public Pages",
          "",
          `- [XConnect Overview](${cleanOrigin}/products/xconnect)`,
          `- [Downloads](${cleanOrigin}/download?product=xconnect)`,
          `- [Documentation](${cleanOrigin}/docs)`,
          `- [Pricing](${cleanOrigin}/prices)`,
        ];
      } else {
        body = [
          `# ${site.siteName}`,
          "",
          ...headerMeta,
          ...(normalizedPath === "/en"
            ? [`Alternate (zh-CN): ${cleanOrigin}/`, ""]
            : [`Alternate (en): ${cleanOrigin}/en`, ""]),
          site.role,
          "",
          `${COMPANY_LEGAL_NAME} builds AI workspace software, secure connectivity, and open infrastructure for hosted and self-managed use.`,
          "",
          "## Core Products & Solutions",
          "",
          `- [XWorkmate](${cleanOrigin}/products/xworkmate) — Unified AI workspace connecting models, agents, tools, and data for continuous execution.`,
          `- [XConnect](${cleanOrigin}/products/xconnect) — Open-source global AI connectivity accelerator with real-time diagnostics across desktop and mobile.`,
          `- [XConnect Zero](${cleanOrigin}/products/xconnect-zero) — Self-hostable zero-trust overlay network built on XConnect-One, XConnect-Gateway, and WireGuard over VLESS/XHTTP TLS (443).`,
          `- [AI Workspace](${cleanOrigin}/products/ai-workspace) — Browser-based AI workspace entry point with no client installation required.`,
          `- [Open Platform](${cleanOrigin}/products/open-platform) — IaC, GitOps, security, identity, and observability architecture for self-managed and multi-cloud platforms.`,
          "",
          "## Key Resources",
          "",
          `- [Products Catalog](${cleanOrigin}/products)`,
          `- [Pricing](${cleanOrigin}/prices)`,
          `- [Downloads](${cleanOrigin}/download)`,
          `- [Documentation](${cleanOrigin}/docs)`,
          `- [Articles](${cleanOrigin}/blogs)`,
          `- [About](${cleanOrigin}/about)`,
          `- [Contact](${cleanOrigin}/contact)`,
        ];
      }
      break;

    case "/products":
      body = [
        "# Products & Solutions",
        "",
        ...headerMeta,
        `${COMPANY_LEGAL_NAME} offers three core products and an open infrastructure solution for hosted and self-managed deployments.`,
        "",
        "## Products",
        "",
        `- **XWorkmate** ([/products/xworkmate](${cleanOrigin}/products/xworkmate)): Unified AI workspace connecting models, agents, tools, and project context.`,
        `- **XConnect** ([/products/xconnect](${cleanOrigin}/products/xconnect)): Open-source global AI connectivity accelerator across iOS, Android, macOS, Windows, and Linux.`,
        `- **XConnect Zero** ([/products/xconnect-zero](${cleanOrigin}/products/xconnect-zero)): Apache-2.0 zero-trust overlay network connecting workstations, containers, and private clusters.`,
        `- **AI Workspace** ([/products/ai-workspace](${cleanOrigin}/products/ai-workspace)): Web workspace for conversations, tasks, tool calls, and delivery without client installation.`,
        "",
        "## Open Infrastructure Solution",
        "",
        `- **Open Platform** ([/products/open-platform](${cleanOrigin}/products/open-platform)): Self-managed deployment and platform governance combining IaC, GitOps, security, identity, and observability.`,
      ];
      break;

    case "/products/xworkmate":
      body = [
        "# XWorkmate — One Workspace for Real AI Work",
        "",
        ...headerMeta,
        "XWorkmate connects models, agents, tools, and data so AI can execute multi-step work and deliver durable results.",
        "",
        "## Problem & Approach",
        "",
        "- Reduces switching overhead across disconnected models, tools, and project contexts.",
        "- Supports desktop/mobile clients and a web workspace configured through open documentation.",
        "- Integrates with XWorkmate Bridge runtime, core skills, and multi-session plugins.",
        "",
        ...formatSourceLinks("xworkmate"),
        "",
        "## Related Links",
        "",
        `- [Downloads](${cleanOrigin}/download)`,
        `- [Documentation](${cleanOrigin}/docs)`,
        `- [Pricing](${cleanOrigin}/prices)`,
      ];
      break;

    case "/products/xconnect":
      body = [
        "# XConnect — Open-Source Global AI Connectivity",
        "",
        ...headerMeta,
        "XConnect is an open-source AI connectivity accelerator for users worldwide, supporting iOS, Android, macOS, Windows, and Linux with real-time diagnostics and repair guidance.",
        "",
        "## Capabilities",
        "",
        "- Cross-device connectivity across desktop and mobile platforms.",
        "- Real-time latency, packet loss, and link-status diagnostics.",
        "- Transparent client releases and open-source components on GitHub.",
        "",
        ...formatSourceLinks("xconnect"),
        "",
        "## Related Links",
        "",
        `- [Download XConnect](${cleanOrigin}/download?product=xconnect)`,
        `- [Documentation](${cleanOrigin}/docs)`,
        `- [Pricing](${cleanOrigin}/prices)`,
      ];
      break;

    case "/products/xconnect-zero":
      body = [
        "# XConnect Zero — Self-Hostable Zero-Trust Overlay",
        "",
        ...headerMeta,
        "XConnect Zero is an Apache-2.0 zero-trust overlay network composed of the single-binary XConnect-One client, XConnect-Gateway Linux relay, and a signed control plane.",
        "",
        "## Architecture Highlights",
        "",
        "- Transports encrypted WireGuard tunnels over VLESS/XHTTP TLS (port 443) for strict firewall and multi-cloud environments.",
        "- Runs XConnect-One as a zero-dependency single binary on macOS, Linux, Windows, and systemd-free Docker containers.",
        "- Fully open-source and self-hostable alongside Open Platform.",
        "",
        ...formatSourceLinks("xconnect-zero"),
        "",
        "## Documentation & Downloads",
        "",
        `- [Architecture & Control-Plane Docs](${cleanOrigin}/docs/reference/xconnect-zero-control-data-plane-readme)`,
        `- [Downloads](${cleanOrigin}/download)`,
      ];
      break;

    case "/products/open-platform":
      body = [
        "# Open Platform — Self-Managed Deployment & Platform Governance",
        "",
        ...headerMeta,
        "Open Platform combines Infrastructure as Code (IaC), GitOps, security, identity, and observability into a reproducible architecture for self-managed and multi-cloud platforms.",
        "",
        "## Who It Is For",
        "",
        "- Engineering and platform teams that require full ownership of code, data, secrets, and deployment topology.",
        "- Built from modular public repositories covering portal, accounts, platform-ops-toolkit, gitops, iac_modules, and playbooks.",
        "",
        ...formatSourceLinks("open-platform"),
        "",
        "## Related Links",
        "",
        `- [Documentation](${cleanOrigin}/docs)`,
        `- [All Products](${cleanOrigin}/products)`,
      ];
      break;

    case "/prices":
      body = [
        "# Pricing & Plans",
        "",
        ...headerMeta,
        "Start with free access rather than a separate trial plan. Subscription tiers, pay-as-you-go usage, and custom terms are published on the public pricing page.",
        "",
        "## Billing & Access Principles",
        "",
        "- Free access tier available for getting started without a separate trial plan.",
        "- Hosted subscription plans and usage-based quotas for AI workspace and connectivity services.",
        "- Self-managed open-source components available directly from public GitHub repositories.",
        "",
        "## Related Links",
        "",
        `- [Products Overview](${cleanOrigin}/products)`,
        `- [Downloads](${cleanOrigin}/download)`,
        `- [Contact Sales & Support](${cleanOrigin}/contact)`,
      ];
      break;

    case "/download":
      body = [
        "# Download Center",
        "",
        ...headerMeta,
        "Download client installers, binaries, and runtime packages from the public download center and official GitHub Releases.",
        "",
        "## Available Product Releases",
        "",
        `- **XWorkmate App & Bridge**: macOS, Windows, Linux, Android ([GitHub Releases](${COMPANY_GITHUB_URL}))`,
        "- **XConnect App**: macOS, Windows, Linux, Android, iOS",
        "- **XConnect-One**: macOS, Linux, Docker, Windows single binary",
        "- **Open Platform / Platform Ops Toolkit**: Self-managed infrastructure releases",
        "",
        "## Related Links",
        "",
        `- [XWorkmate](${cleanOrigin}/products/xworkmate)`,
        `- [XConnect](${cleanOrigin}/products/xconnect)`,
        `- [XConnect Zero](${cleanOrigin}/products/xconnect-zero)`,
      ];
      break;

    case "/about":
    case "/company":
      body = [
        `# About ${COMPANY_LEGAL_NAME}`,
        "",
        ...headerMeta,
        `${COMPANY_LEGAL_NAME} (${site.siteName}) builds AI workspace software, open-source connectivity tools, and reproducible multi-cloud platform infrastructure.`,
        "",
        "## Company Identity",
        "",
        `- **Legal Entity**: ${COMPANY_LEGAL_NAME}`,
        `- **Primary Brand Site**: ${BRAND_ORIGIN}`,
        `- **Support Email**: ${COMPANY_SUPPORT_EMAIL}`,
        `- **GitHub Organization**: ${COMPANY_GITHUB_URL}`,
        "",
        "## Explore",
        "",
        `- [Products & Solutions](${cleanOrigin}/products)`,
        `- [Documentation](${cleanOrigin}/docs)`,
        `- [Contact](${cleanOrigin}/contact)`,
      ];
      break;

    case "/contact":
    case "/support":
      body = [
        `# Contact & Support — ${COMPANY_LEGAL_NAME}`,
        "",
        ...headerMeta,
        `Reach ${COMPANY_LEGAL_NAME} for product support, enterprise inquiries, security disclosures, or account assistance.`,
        "",
        "## Support Channels",
        "",
        `- **Support Email**: ${COMPANY_SUPPORT_EMAIL}`,
        `- **Documentation**: ${cleanOrigin}/docs`,
        `- **Support Center**: ${cleanOrigin}/support`,
        `- **GitHub**: ${COMPANY_GITHUB_URL}`,
      ];
      break;

    case "/privacy":
      body = [
        `# Privacy Policy — ${COMPANY_LEGAL_NAME}`,
        "",
        ...headerMeta,
        `This document summarizes public privacy and data-handling entry points for services operated by ${COMPANY_LEGAL_NAME}.`,
        "",
        "## Key Information",
        "",
        `- Refer to the full web page at ${canonicalUrl} for the complete privacy policy text.`,
        `- Account deletion guidance is available at ${cleanOrigin}/account-deletion.`,
        `- For privacy inquiries, contact ${COMPANY_SUPPORT_EMAIL}.`,
      ];
      break;

    case "/terms":
      body = [
        `# Terms of Service — ${COMPANY_LEGAL_NAME}`,
        "",
        ...headerMeta,
        `This document summarizes public terms of service entry points for products and hosted services operated by ${COMPANY_LEGAL_NAME}.`,
        "",
        "## Key Information",
        "",
        `- Effective Date: October 1, 2026 | Last Updated: December 24, 2026.`,
        `- Refer to the full web page at ${canonicalUrl} for the complete terms of service.`,
        `- Open-source components are governed by the license declared in their respective public repositories.`,
        `- Free trial / non-subscribed accounts (including newly registered accounts, existing online non-subscribed free accounts, and Apple IAP Sandbox trials) receive a one-time, non-renewable, non-resettable trial limit of 3 days OR 5.00 GB (5,000,000,000 bytes), whichever occurs first. Once either limit is reached, remaining trial traffic is cleared to zero and hosted node/proxy configuration is paused; activating a paid subscription restores hosted traffic quota and node configuration. Self-hosted configurations imported by users in the client are unaffected.`,
        `- For legal or support questions, contact ${COMPANY_SUPPORT_EMAIL}.`,
      ];
      break;

    default:
      body = [
        `# ${site.siteName} — ${normalizedPath}`,
        "",
        ...headerMeta,
        site.role,
        "",
        `This is the agent-readable Markdown summary for [${canonicalUrl}](${canonicalUrl}).`,
        "",
        "## Primary Sections",
        "",
        `- [Home](${cleanOrigin}/)`,
        `- [Products](${cleanOrigin}/products)`,
        `- [Pricing](${cleanOrigin}/prices)`,
        `- [Downloads](${cleanOrigin}/download)`,
        `- [Documentation](${cleanOrigin}/docs)`,
        `- [Articles](${cleanOrigin}/blogs)`,
        `- [About](${cleanOrigin}/about)`,
        `- [Contact](${cleanOrigin}/contact)`,
      ];
      break;
  }

  return [...body, ...buildDiscoveryFooter(cleanOrigin), ""].join("\n");
}
