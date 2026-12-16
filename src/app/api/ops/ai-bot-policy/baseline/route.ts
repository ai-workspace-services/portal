import { NextRequest, NextResponse } from "next/server";

import {
  ANTHROPIC_BLOCKED_AGENTS,
  BASELINE_MANAGED_SITES,
  CONSOLE_HOST,
  VISIBLE_SEARCH_AND_AI_AGENTS,
} from "@/lib/seoHostPolicy";
import { requireOpsWafAccess } from "@server/waf/auth";

export const dynamic = "force-dynamic";

const PROBE_USER_AGENT = "XWork-SEO-Baseline-Probe/1.0";
const PROBE_TIMEOUT_MS = 8_000;

type RobotsRule = {
  type: "allow" | "disallow";
  path: string;
};

export type RobotsBaselineResult = {
  cloudflareManagedRobots: boolean;
  anthropicBlockedAll: boolean;
  missingAnthropicUas: string[];
  allowedVisibleAgents: string[];
  sitemaps: string[];
};

export type HtmlBaselineResult = {
  canonical: string | null;
  canonicalMatchesSelf: boolean;
  leaksConsoleDomain: boolean;
  metaRobots: string | null;
  jsonLdTypes: string[];
  jsonLdOk: boolean;
};

export type BaselineManagedSite = {
  domain: string;
  origin: string;
  label: string;
  role: string;
};

export type SiteBaselineReport = BaselineManagedSite &
  RobotsBaselineResult &
  HtmlBaselineResult & {
    robotsStatus: number | null;
    llmsTxtStatus: number | null;
    llmsTxtOk: boolean;
    homeStatus: number | null;
    error?: string;
  };

export type EvaluateSiteBaselineInput = {
  site: BaselineManagedSite;
  robotsStatus: number | null;
  robotsTxt: string;
  llmsTxtStatus: number | null;
  llmsTxt: string;
  homeStatus: number | null;
  homeHtml: string;
  error?: string;
};

function isRootDisallowed(
  agentName: string,
  groups: Map<string, RobotsRule[]>,
): boolean {
  const target = agentName.toLowerCase();
  let bestPrefixLength = 0;
  let specificRules: RobotsRule[] = [];

  for (const [groupAgent, rules] of groups.entries()) {
    if (groupAgent === "*") {
      continue;
    }
    if (target === groupAgent || target.startsWith(groupAgent)) {
      if (groupAgent.length > bestPrefixLength) {
        bestPrefixLength = groupAgent.length;
        specificRules = [...rules];
      } else if (groupAgent.length === bestPrefixLength) {
        specificRules.push(...rules);
      }
    }
  }

  const activeRules =
    bestPrefixLength > 0 ? specificRules : (groups.get("*") ?? []);

  let longestMatchLength = 0;
  let hasAllowAtMax = false;
  let hasDisallowAtMax = false;

  for (const rule of activeRules) {
    if (rule.path !== "/" && rule.path !== "/*" && rule.path !== "/$") {
      continue;
    }
    const len = rule.path.length;
    if (len > longestMatchLength) {
      longestMatchLength = len;
      hasAllowAtMax = rule.type === "allow";
      hasDisallowAtMax = rule.type === "disallow";
    } else if (len === longestMatchLength) {
      if (rule.type === "allow") {
        hasAllowAtMax = true;
      } else {
        hasDisallowAtMax = true;
      }
    }
  }

  if (longestMatchLength === 0) {
    return false;
  }

  // RFC 9309: when Allow and Disallow share the same longest match length, Allow wins.
  return hasDisallowAtMax && !hasAllowAtMax;
}

/**
 * Parses a site's robots.txt per RFC 9309 group matching to evaluate
 * Cloudflare Managed headers, Anthropic 4-UA coverage, allowed search/AI bots,
 * and declared sitemaps.
 */
export function parseRobotsBaseline(robotsTxt: string): RobotsBaselineResult {
  const cloudflareManagedRobots = robotsTxt.includes("# BEGIN Cloudflare Managed");
  const groups = new Map<string, RobotsRule[]>();
  const sitemapSet = new Set<string>();

  let currentAgents: string[] = [];
  let seenRuleInGroup = false;

  const lines = robotsTxt.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.split("#")[0]?.trim() ?? "";
    if (!line) {
      continue;
    }

    const match = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!match) {
      continue;
    }

    const directive = match[1].toLowerCase();
    const value = match[2].trim();

    if (directive === "sitemap") {
      if (value) {
        sitemapSet.add(value);
      }
      continue;
    }

    if (directive === "user-agent") {
      const agent = value.toLowerCase();
      if (!agent) {
        continue;
      }
      if (seenRuleInGroup) {
        currentAgents = [];
        seenRuleInGroup = false;
      }
      if (!currentAgents.includes(agent)) {
        currentAgents.push(agent);
      }
      if (!groups.has(agent)) {
        groups.set(agent, []);
      }
      continue;
    }

    if (directive === "allow" || directive === "disallow") {
      seenRuleInGroup = true;
      if (currentAgents.length === 0 || !value) {
        continue;
      }
      const rule: RobotsRule = {
        type: directive,
        path: value,
      };
      for (const agent of currentAgents) {
        const list = groups.get(agent) ?? [];
        list.push(rule);
        groups.set(agent, list);
      }
    }
  }

  const missingAnthropicUas = ANTHROPIC_BLOCKED_AGENTS.filter(
    (ua) => !isRootDisallowed(ua, groups),
  );
  const allowedVisibleAgents = VISIBLE_SEARCH_AND_AI_AGENTS.filter(
    (ua) => !isRootDisallowed(ua, groups),
  );

  return {
    cloudflareManagedRobots,
    anthropicBlockedAll: missingAnthropicUas.length === 0,
    missingAnthropicUas: [...missingAnthropicUas],
    allowedVisibleAgents: [...allowedVisibleAgents],
    sitemaps: [...sitemapSet],
  };
}

function extractHtmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const value = (match[2] ?? match[3] ?? match[4] ?? "").trim();
    attrs[key] = value;
  }
  return attrs;
}

function collectJsonLdTypes(node: unknown, types: Set<string>): void {
  if (!node || typeof node !== "object") {
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      collectJsonLdTypes(item, types);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  const rawType = record["@type"];
  if (typeof rawType === "string" && rawType.trim()) {
    types.add(rawType.trim());
  } else if (Array.isArray(rawType)) {
    for (const entry of rawType) {
      if (typeof entry === "string" && entry.trim()) {
        types.add(entry.trim());
      }
    }
  }

  if (Array.isArray(record["@graph"])) {
    for (const graphItem of record["@graph"]) {
      collectJsonLdTypes(graphItem, types);
    }
  }
}

/**
 * Extracts canonical URL, meta robots, og:url leak checks, and JSON-LD schema
 * types from a site's homepage HTML.
 */
export function parseHtmlBaseline(
  html: string,
  origin: string,
): HtmlBaselineResult {
  const normalizedOrigin = origin.replace(/\/$/, "");
  let canonical: string | null = null;
  let ogUrl: string | null = null;
  let metaRobots: string | null = null;

  const linkRegex = /<link\b[^>]*>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    const attrs = extractHtmlAttributes(linkMatch[0]);
    const relTokens = (attrs.rel ?? "")
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (relTokens.includes("canonical") && attrs.href) {
      canonical = attrs.href;
      break;
    }
  }

  const metaRegex = /<meta\b[^>]*>/gi;
  let metaMatch: RegExpExecArray | null;
  while ((metaMatch = metaRegex.exec(html)) !== null) {
    const attrs = extractHtmlAttributes(metaMatch[0]);
    const name = attrs.name?.toLowerCase();
    const property = attrs.property?.toLowerCase();

    if (name === "robots" && attrs.content !== undefined && metaRobots === null) {
      metaRobots = attrs.content;
    }
    if ((property === "og:url" || name === "og:url") && attrs.content && ogUrl === null) {
      ogUrl = attrs.content;
    }
  }

  const jsonLdTypeSet = new Set<string>();
  const jsonLdRawBlocks: string[] = [];
  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  while ((scriptMatch = scriptRegex.exec(html)) !== null) {
    const attrs = extractHtmlAttributes(`<script ${scriptMatch[1]}>`);
    const scriptType = (attrs.type ?? "").toLowerCase().split(";")[0].trim();
    if (scriptType !== "application/ld+json") {
      continue;
    }

    const rawBody = scriptMatch[2].trim();
    if (!rawBody) {
      continue;
    }
    jsonLdRawBlocks.push(rawBody);

    try {
      const parsed: unknown = JSON.parse(rawBody);
      collectJsonLdTypes(parsed, jsonLdTypeSet);
    } catch {
      // Ignore malformed JSON-LD blocks without crashing the baseline check.
    }
  }

  const lowerConsoleHost = CONSOLE_HOST.toLowerCase();
  const canonicalMatchesSelf = Boolean(
    canonical &&
      (canonical === normalizedOrigin ||
        canonical.startsWith(`${normalizedOrigin}/`) ||
        canonical.startsWith(`${normalizedOrigin}?`)) &&
      !canonical.toLowerCase().includes(lowerConsoleHost),
  );

  const leaksConsoleDomain = Boolean(
    canonical?.toLowerCase().includes(lowerConsoleHost) ||
      ogUrl?.toLowerCase().includes(lowerConsoleHost) ||
      jsonLdRawBlocks.some((raw) => raw.toLowerCase().includes(lowerConsoleHost)),
  );

  const jsonLdTypes = [...jsonLdTypeSet];

  return {
    canonical,
    canonicalMatchesSelf,
    leaksConsoleDomain,
    metaRobots,
    jsonLdTypes,
    jsonLdOk: jsonLdTypes.length > 0,
  };
}

/**
 * Combines fetched HTTP statuses and payloads for a managed site into a
 * normalized baseline report.
 */
export function evaluateSiteBaseline(
  input: EvaluateSiteBaselineInput,
): SiteBaselineReport {
  const robotsBody =
    input.robotsStatus !== null &&
    input.robotsStatus >= 200 &&
    input.robotsStatus < 400
      ? input.robotsTxt
      : "";
  const homeBody =
    input.homeStatus !== null &&
    input.homeStatus >= 200 &&
    input.homeStatus < 400
      ? input.homeHtml
      : "";

  const robotsResult = parseRobotsBaseline(robotsBody);
  const htmlResult = parseHtmlBaseline(homeBody, input.site.origin);
  const llmsTxtOk =
    input.llmsTxtStatus !== null &&
    input.llmsTxtStatus >= 200 &&
    input.llmsTxtStatus < 300 &&
    input.llmsTxt.trim().length > 0;

  return {
    domain: input.site.domain,
    origin: input.site.origin,
    label: input.site.label,
    role: input.site.role,
    robotsStatus: input.robotsStatus,
    ...robotsResult,
    llmsTxtStatus: input.llmsTxtStatus,
    llmsTxtOk,
    homeStatus: input.homeStatus,
    ...htmlResult,
    ...(input.error ? { error: input.error } : {}),
  };
}

type ProbeFetchOutcome = {
  status: number | null;
  text: string;
  error?: string;
};

async function probeResource(url: string): Promise<ProbeFetchOutcome> {
  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      headers: {
        "User-Agent": PROBE_USER_AGENT,
      },
    });
    const text = await response.text().catch(() => "");
    return {
      status: response.status,
      text,
    };
  } catch (error) {
    return {
      status: null,
      text: "",
      error: error instanceof Error ? error.message : "probe_fetch_failed",
    };
  }
}

async function inspectManagedSite(
  site: BaselineManagedSite,
): Promise<SiteBaselineReport> {
  const [robotsOutcome, llmsOutcome, homeOutcome] = await Promise.all([
    probeResource(`${site.origin}/robots.txt`),
    probeResource(`${site.origin}/llms.txt`),
    probeResource(`${site.origin}/`),
  ]);

  const errors = [
    robotsOutcome.error ? `robots.txt: ${robotsOutcome.error}` : null,
    llmsOutcome.error ? `llms.txt: ${llmsOutcome.error}` : null,
    homeOutcome.error ? `home: ${homeOutcome.error}` : null,
  ].filter((msg): msg is string => Boolean(msg));

  return evaluateSiteBaseline({
    site,
    robotsStatus: robotsOutcome.status,
    robotsTxt: robotsOutcome.text,
    llmsTxtStatus: llmsOutcome.status,
    llmsTxt: llmsOutcome.text,
    homeStatus: homeOutcome.status,
    homeHtml: homeOutcome.text,
    error: errors.length > 0 ? errors.join("; ") : undefined,
  });
}

export async function GET(request: NextRequest) {
  const auth = await requireOpsWafAccess(request);
  if (!auth.ok) {
    return auth.response;
  }

  // SSRF-safe: ignore any user-supplied URL/query params and inspect only hardcoded managed sites.
  const sites = await Promise.all(
    BASELINE_MANAGED_SITES.map((site) =>
      inspectManagedSite({
        domain: site.domain,
        origin: site.origin,
        label: site.label,
        role: site.role,
      }),
    ),
  );

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    sites,
  });
}
