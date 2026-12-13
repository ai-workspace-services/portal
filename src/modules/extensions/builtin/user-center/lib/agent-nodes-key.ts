const AGENT_NODES_CACHE = "user-center-agent-nodes";

export function agentNodesKey(
  accountId: string | null | undefined,
  proxyUuid: string | null | undefined,
) {
  return accountId
    ? ([AGENT_NODES_CACHE, accountId, proxyUuid?.trim() ?? ""] as const)
    : null;
}

export function isAccountNodeCacheKey(
  key: unknown,
  accountId: string | null | undefined,
  proxyUuid: string | null | undefined,
): boolean {
  if (Array.isArray(key) && key[0] === "team-nodes") {
    return Boolean(accountId && key[1] === accountId);
  }
  const accountKey = agentNodesKey(accountId, proxyUuid);
  return Boolean(
    accountKey &&
    Array.isArray(key) &&
    key.length === accountKey.length &&
    accountKey.every((value, index) => key[index] === value),
  );
}
