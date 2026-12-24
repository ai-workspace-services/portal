"use client";

import BoundaryLink from "@/components/common/BoundaryLink";
import {
  XdsBadge,
  XdsCard,
  XdsCardBody,
  XdsCardHead,
} from "@/components/ui/xds";
import type { AccountUsageSummary } from "../lib/fetchAccountUsage";
import {
  getStoreSubscriptionProvider,
  isActiveSubscriptionRecord,
  storeProviderLabel,
  storeProviderManageHint,
  storeProviderShortLabel,
  type StoreSubscriptionProvider,
  type SubscriptionStatusRecord,
} from "./SubscriptionStatusCard";

const DASH = "—";

/** Resolve which store (if any) currently bills an active subscription. */
export function resolveActiveStoreProvider(
  records: SubscriptionStatusRecord[] | undefined,
): StoreSubscriptionProvider | null {
  const record = (records ?? [])
    .filter(isActiveSubscriptionRecord)
    .find((item) => getStoreSubscriptionProvider(item.provider) !== null);
  return getStoreSubscriptionProvider(record?.provider);
}

function formatDate(value: string | null | undefined, zh: boolean) {
  if (!value || !Number.isFinite(Date.parse(value))) return DASH;
  return new Date(value).toLocaleDateString(zh ? "zh-CN" : "en");
}

function resolvePlanBadge(
  usageSummary: AccountUsageSummary | undefined,
  zh: boolean,
): { tone: "neutral" | "success" | "warning" | "danger"; label: string } {
  const currentPlan = usageSummary?.currentPlan;
  const isUnassignedDefault =
    usageSummary?.planAssignmentStatus === "unassigned" ||
    currentPlan?.assigned === false ||
    currentPlan?.source === "local_catalog_default";

  if (!currentPlan || isUnassignedDefault) {
    return {
      tone: "neutral",
      label: zh ? "无有效订阅" : "No active subscription",
    };
  }

  const periodEndTs =
    typeof usageSummary?.periodEnd === "string"
      ? Date.parse(usageSummary.periodEnd)
      : Number.NaN;
  const periodExpired =
    Number.isFinite(periodEndTs) && periodEndTs <= Date.now();
  const isPaused =
    usageSummary?.networkAccessState === "paused" ||
    usageSummary?.networkAccessState === "blocked" ||
    usageSummary?.quotaExhausted === true;

  if (usageSummary?.networkAccessReason === "trial_exhausted") {
    return {
      tone: "danger",
      label: zh ? "体验已用尽" : "Trial exhausted",
    };
  }
  if (usageSummary?.quotaExhausted === true) {
    return {
      tone: "danger",
      label: zh ? "配额已用尽" : "Quota exhausted",
    };
  }
  if (periodExpired) {
    return {
      tone: "neutral",
      label: zh ? "已到期" : "Expired",
    };
  }
  if (isPaused) {
    return {
      tone: "warning",
      label: zh ? "已暂停" : "Paused",
    };
  }

  const planIdentity = `${currentPlan.planId ?? ""} ${currentPlan.packageName ?? ""} ${currentPlan.displayName ?? ""}`;
  const isWhitelist =
    usageSummary?.isWhitelistFree === true ||
    /whitelist|白名单/i.test(planIdentity);
  const isTrial =
    usageSummary?.isOneTimeTrial === true ||
    /trial|free|体验/i.test(planIdentity);

  if (isWhitelist) {
    return {
      tone: "success",
      label: zh ? "免费体验有效" : "Free trial active",
    };
  }
  if (isTrial) {
    return {
      tone: "success",
      label: zh ? "体验中" : "Trial active",
    };
  }
  return {
    tone: "success",
    label: zh ? "方案有效" : "Plan active",
  };
}

export default function PanelSubscriptionCard({
  records,
  usageSummary,
  zh,
}: {
  records: SubscriptionStatusRecord[] | undefined;
  usageSummary?: AccountUsageSummary;
  zh: boolean;
}) {
  const active = (records ?? []).filter(isActiveSubscriptionRecord);
  const storeRecord = active.find(
    (item) => getStoreSubscriptionProvider(item.provider) !== null,
  );
  const storeProvider = getStoreSubscriptionProvider(storeRecord?.provider);
  const stripeRecord = active.find(
    (item) =>
      getStoreSubscriptionProvider(item.provider) === null &&
      (!item.kind || item.kind === "subscription") &&
      (!item.provider || item.provider.toLowerCase() === "stripe"),
  );
  const primary = storeRecord ?? stripeRecord;
  const expiresAt =
    (typeof primary?.meta?.expiresAt === "string"
      ? primary.meta.expiresAt
      : null) ?? usageSummary?.periodEnd;
  const canceling = primary?.status.toLowerCase() === "canceling";
  const fallbackBadge = primary ? null : resolvePlanBadge(usageSummary, zh);

  return (
    <XdsCard data-testid="panel-subscription-card">
      <XdsCardHead
        title={zh ? "订阅" : "Subscription"}
        actions={
          <BoundaryLink
            href="/panel/subscription"
            className="xds-btn xds-btn-secondary xds-btn-sm"
          >
            {zh ? "查看订阅详情" : "Manage subscription"}
          </BoundaryLink>
        }
      />
      <XdsCardBody>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold">
            {usageSummary?.currentPlan?.displayName ?? DASH}
          </span>
          {primary ? (
            <XdsBadge tone={canceling ? "warning" : "success"}>
              {canceling
                ? zh
                  ? "即将到期"
                  : "Canceling"
                : zh
                  ? "订阅有效"
                  : "Active"}
            </XdsBadge>
          ) : fallbackBadge ? (
            <XdsBadge tone={fallbackBadge.tone}>{fallbackBadge.label}</XdsBadge>
          ) : null}
          {storeProvider ? (
            <XdsBadge tone="neutral">
              {storeProviderShortLabel(storeProvider)}
            </XdsBadge>
          ) : null}
        </div>
        <p className="xds-t-caption xds-mt-12">
          {zh ? "到期日" : "Expires on"}：{formatDate(expiresAt, zh)}
        </p>
        {storeProvider ? (
          <div className="xds-mt-12 text-sm leading-6">
            <p className="font-medium">{storeProviderLabel(storeProvider, zh)}</p>
            <p className="xds-t-caption">
              {storeProviderManageHint(storeProvider, zh)}
            </p>
          </div>
        ) : stripeRecord ? (
          <div className="xds-mt-12 text-sm leading-6">
            <p className="font-medium">
              {zh ? "网页订阅 (Stripe)" : "Web subscription (Stripe)"}
            </p>
            <p className="xds-t-caption">
              {zh
                ? "网页订阅在客户端使用邮箱或用户名登录后即可使用，不会同步到 App Store / Google Play 应用内订阅。"
                : "Web subscriptions are used in the app by signing in with your email or username. They do not sync to App Store / Google Play in-app subscriptions."}
            </p>
          </div>
        ) : null}
      </XdsCardBody>
    </XdsCard>
  );
}
