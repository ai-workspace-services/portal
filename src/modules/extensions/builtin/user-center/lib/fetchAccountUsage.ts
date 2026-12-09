"use client";

type AccountUsageError = Error & {
  status?: number;
  code?: string;
};

export type PoolUsageBreakdownEntry = {
  uplinkBytes: number;
  downlinkBytes: number;
  totalBytes: number;
};

export type AccountUsageSummary = {
  accountUuid: string;
  totalBytes: number;
  sourceOfTruth?: string;
  uplinkBytes?: number;
  downlinkBytes?: number;
  currentBalance?: number;
  currentBalanceUsd?: number;
  remainingIncludedQuota?: number;
  includedQuotaBytes?: number;
  highSpeedQuotaBytes?: number;
  remainingHighSpeedQuota?: number;
  highSpeedUsedBytes?: number;
  highSpeedUsagePercent?: number;
  highSpeedQuotaExhausted?: boolean;
  vpsQuotaBytes?: number;
  remainingVpsQuota?: number;
  vpsUsedBytes?: number;
  vpsUsagePercent?: number;
  vpsQuotaExhausted?: boolean;
  poolUsageBreakdown?: Record<string, PoolUsageBreakdownEntry>;
  currentPlan?: AccountPlanSummary | null;
  defaultPlan?: AccountPlanSummary | null;
  planAssignmentStatus?: "assigned" | "unassigned";
  usedBytes?: number;
  usagePercent?: number;
  periodStart?: string | null;
  periodEnd?: string | null;
  syncDelaySeconds?: number;
  lastBucketAt?: string | null;
  suspendState?: string;
  throttleState?: string;
  quotaExhausted?: boolean;
  isWhitelistFree?: boolean;
  isOneTimeTrial?: boolean;
  networkAccessState?: "active" | "paused" | "blocked" | "";
  networkAccessReason?:
    | "quota_exhausted"
    | "trial_exhausted"
    | "subscription_required"
    | "billing_suspended"
    | "operator_paused"
    | "account_inactive"
    | "unknown"
    | "";
  arrears?: boolean;
  billingProfile?: AccountBillingProfile;
};

export type AccountPolicy = {
  accountUuid: string;
  preferredStrategy: string;
  eligibleNodeGroups?: string[];
  authState?: string;
  expiresAt?: string;
  degradeMode?: string;
};

export type AccountBillingProfile = {
  packageName?: string;
  includedQuotaBytes?: number;
  highSpeedQuotaBytes?: number;
  basePricePerByte?: number;
  regionMultiplier?: number;
  lineMultiplier?: number;
  pricingRuleVersion?: string;
};

export type AccountPlanSummary = {
  planId?: string;
  displayName: string;
  packageName: string;
  /** Effective limit for an assigned account, or the catalog limit for a reference plan. */
  maxTrafficBytes: number;
  /** Current catalog template limit, which can differ from a prior assignment snapshot. */
  catalogMaxTrafficBytes?: number;
  quotaCycle?: string;
  unlimited: boolean;
  assigned: boolean;
  source:
    | "subscription_import"
    | "account_entitlement"
    | "account_billing_profile"
    | "local_catalog_default";
};

export type AccountUsageBucket = {
  bucketStart: string;
  nodeId?: string;
  accountUuid: string;
  region?: string;
  lineCode?: string;
  uplinkBytes: number;
  downlinkBytes: number;
  totalBytes: number;
};

export type AccountUsageBucketsResponse = {
  accountUuid: string;
  sourceOfTruth?: string;
  buckets?: AccountUsageBucket[];
};

export type BillingLedgerEntry = {
  id: string;
  entryType: string;
  currency?: "CNY" | "USD" | string;
  ratedBytes: number;
  amountDelta: number;
  balanceAfter: number;
  pricingRuleVersion?: string;
  bucketStart?: string;
  bucketEnd?: string;
  createdAt?: string;
};

export type AccountBillingSummary = {
  accountUuid: string;
  sourceOfTruth?: string;
  quotaState?: {
    currentBalance?: number;
    remainingIncludedQuota?: number;
    arrears?: boolean;
    throttleState?: string;
    suspendState?: string;
  };
  billingProfile?: AccountBillingProfile;
  currentPlan?: AccountPlanSummary | null;
  defaultPlan?: AccountPlanSummary | null;
  planAssignmentStatus?: "assigned" | "unassigned";
  ledger?: BillingLedgerEntry[];
};

function toError(payload: unknown, status: number): AccountUsageError {
  const message =
    payload &&
    typeof payload === "object" &&
    "message" in payload &&
    typeof payload.message === "string"
      ? payload.message
      : payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof payload.error === "string"
        ? payload.error
        : `Request failed (${status})`;
  const error = new Error(message) as AccountUsageError;
  error.status = status;
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    error.code = payload.error;
  }
  return error;
}

async function requestJSON<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw toError(payload, response.status);
  }
  return payload as T;
}

export async function fetchAccountUsageSummary(): Promise<AccountUsageSummary> {
  const usage = await requestJSON<AccountUsageSummary>(
    "/api/account/usage/summary",
  );
  // Metering's effective allowance takes precedence over catalog display metadata.
  if (
    usage.currentPlan?.assigned &&
    typeof usage.includedQuotaBytes === "number" &&
    Number.isFinite(usage.includedQuotaBytes) &&
    usage.includedQuotaBytes >= 0
  ) {
    usage.currentPlan = {
      ...usage.currentPlan,
      maxTrafficBytes: usage.includedQuotaBytes,
    };
  }
  return usage;
}

export async function fetchAccountPolicy(): Promise<AccountPolicy | null> {
  try {
    return await requestJSON<AccountPolicy>("/api/account/policy");
  } catch (error) {
    const failure = error as AccountUsageError;
    // A candidate without policy generation has no snapshot yet. Cache the
    // explicit empty state instead of repeatedly retrying a known absence.
    // Authentication, unknown routes and infrastructure errors remain errors.
    if (failure.status === 404 && failure.code === "policy_not_found")
      return null;
    throw error;
  }
}

// Buckets are per-minute; the caller decides how far back to look (e.g.
// month-to-date) and reduces them into hour/day/month totals client-side —
// the API has no separate rollup endpoint for that.
export function fetchAccountUsageBuckets(
  start?: Date,
  end?: Date,
): Promise<AccountUsageBucketsResponse> {
  const params = new URLSearchParams();
  if (start) params.set("start", start.toISOString());
  if (end) params.set("end", end.toISOString());
  const query = params.toString();
  return requestJSON<AccountUsageBucketsResponse>(
    `/api/account/usage/buckets${query ? `?${query}` : ""}`,
  );
}

export function fetchAccountBillingSummary(): Promise<AccountBillingSummary> {
  return requestJSON<AccountBillingSummary>("/api/account/billing/summary");
}
