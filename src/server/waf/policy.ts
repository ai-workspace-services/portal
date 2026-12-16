import {
  ANTHROPIC_BLOCKED_AGENTS,
  VISIBLE_SEARCH_AND_AI_AGENTS,
} from "@/lib/seoHostPolicy";

export type SanitizeBlockedBotsOptions = {
  enforceAnthropic?: boolean;
};

export type SanitizeBlockedBotsResult = {
  bots: string[];
  rejectedProtected: string[];
};

/**
 * Checks whether a crawler User-Agent token matches any protected visible
 * search or AI citation agent that must never be written to WAF block rules.
 */
export function isProtectedSearchOrAiBot(ua: string): boolean {
  const normalized = ua.trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  return VISIBLE_SEARCH_AND_AI_AGENTS.some((token) => {
    const lowerToken = token.toLowerCase();
    return normalized === lowerToken || normalized.includes(lowerToken);
  });
}

/**
 * Trims and deduplicates candidate blocked bot User-Agents, separates out
 * protected search/AI citation agents, and optionally prepends all mandatory
 * Anthropic agents without duplication.
 */
export function sanitizeBlockedBots(
  bots: string[],
  options?: SanitizeBlockedBotsOptions,
): SanitizeBlockedBotsResult {
  const enforceAnthropic = Boolean(options?.enforceAnthropic);
  const seen = new Set<string>();
  const rejectedProtected: string[] = [];
  const otherBots: string[] = [];

  if (enforceAnthropic) {
    for (const anthropicBot of ANTHROPIC_BLOCKED_AGENTS) {
      seen.add(anthropicBot.toLowerCase());
    }
  }

  for (const raw of bots) {
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    if (!trimmed) {
      continue;
    }

    const key = trimmed.toLowerCase();
    if (isProtectedSearchOrAiBot(trimmed)) {
      if (!seen.has(key)) {
        seen.add(key);
        rejectedProtected.push(trimmed);
      }
      continue;
    }

    if (!seen.has(key)) {
      seen.add(key);
      otherBots.push(trimmed);
    }
  }

  return {
    bots: enforceAnthropic
      ? [...ANTHROPIC_BLOCKED_AGENTS, ...otherBots]
      : otherBots,
    rejectedProtected,
  };
}
