"use client";

import { Clock3, History, ShieldCheck } from "lucide-react";

import { formatBytes } from "@lib/format";
import type {
  AccountPlanSummary,
  AccountUsageSummary,
} from "../lib/fetchAccountUsage";
import { networkAccessLabel } from "../lib/accountSyncPresentation";
import {
  XdsBadge,
  XdsButton,
  XdsCard,
  XdsCardBody,
  XdsCardHead,
  XdsMeter,
} from "@/components/ui/xds";
import MembershipTierMark from "../components/MembershipTierMark";
import billingPolicy from "@/data/content/billing-policy.json";

export type SubscriptionStatusRecord = {
  id: string;
  provider?: string;
  kind?: string;
  externalId?: string;
  status: string;
  planId?: string;
  createdAt?: string;
  cancelledAt?: string;
  meta?: Record<string, unknown>;
};

type SubscriptionStatusCardProps = {
  records: SubscriptionStatusRecord[];
  usageSummary?: AccountUsageSummary;
  zh: boolean;
  onResume?: (externalId: string) => void;
  resuming?: boolean;
  mfaReady?: boolean;
};

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function planQuotaLabel(plan?: AccountPlanSummary | null, zh = true): string {
  if (!plan) return "—";
  if (plan.unlimited) return zh ? "无限制" : "Unlimited";
  return formatBytes(plan.maxTrafficBytes);
}

export type StoreSubscriptionProvider = "apple" | "google_play";

export function getStoreSubscriptionProvider(
  provider?: string,
): StoreSubscriptionProvider | null {
  const normalized = provider?.trim().toLowerCase();
  if (normalized === "apple" || normalized === "google_play") {
    return normalized;
  }
  return null;
}

export function storeProviderLabel(
  provider: StoreSubscriptionProvider,
  zh: boolean,
): string {
  if (provider === "apple") {
    return zh
      ? "由 Apple App Store 订阅与管理"
      : "Managed via Apple App Store";
  }
  return zh ? "由 Google Play 订阅与管理" : "Managed via Google Play";
}

export function storeProviderShortLabel(
  provider: StoreSubscriptionProvider,
): string {
  return provider === "apple" ? "App Store" : "Google Play";
}

export function storeProviderManageHint(
  provider: StoreSubscriptionProvider,
  zh: boolean,
): string {
  if (provider === "apple") {
    return zh
      ? "该订阅由 Apple App Store 扣费与管理。如需取消、变更套餐或申请退款，请前往 iPhone「设置 → Apple 账户 → 订阅」。"
      : "This subscription is billed and managed by the Apple App Store. To cancel, change plans, or request a refund, go to iPhone Settings → Apple Account → Subscriptions.";
  }
  return zh
    ? "该订阅由 Google Play 扣费与管理。如需取消、变更套餐或申请退款，请前往 Google Play 商店「个人资料 → 付款和订阅 → 订阅」。"
    : "This subscription is billed and managed by Google Play. To cancel, change plans, or request a refund, open the Google Play Store → Profile → Payments & subscriptions → Subscriptions.";
}

export function isActiveSubscriptionRecord(
  record: SubscriptionStatusRecord,
): boolean {
  const status = record.status.toLowerCase();
  if (status !== "active" && status !== "trialing" && status !== "canceling")
    return false;
  const expiresAt = record.meta?.expiresAt;
  if (typeof expiresAt !== "string") return true;
  const timestamp = new Date(expiresAt).getTime();
  return Number.isNaN(timestamp) || timestamp > Date.now();
}

export function subscriptionExpired(
  records: SubscriptionStatusRecord[],
  usage?: AccountUsageSummary,
) {
  if (
    usage?.networkAccessState !== "paused" ||
    usage.networkAccessReason !== "subscription_required"
  )
    return false;
  const subscriptions = records.filter((r) => r.kind === "subscription");
  return (
    !subscriptions.some(isActiveSubscriptionRecord) &&
    subscriptions.some((r) => {
      const end = r.meta?.expiresAt;
      return (
        r.status.toLowerCase() === "expired" ||
        (typeof end === "string" && Date.parse(end) <= Date.now())
      );
    })
  );
}

function isCancelingStripeRecord(record: SubscriptionStatusRecord): boolean {
  if (record.status.toLowerCase() !== "canceling") return false;
  if (record.provider && record.provider.toLowerCase() !== "stripe")
    return false;
  if (record.kind && record.kind !== "subscription") return false;
  return isActiveSubscriptionRecord(record);
}

function activeRecordEnd(record?: SubscriptionStatusRecord): string | null {
  if (!record) return null;
  const expiresAt = record.meta?.expiresAt;
  return typeof expiresAt === "string" ? expiresAt : null;
}

export default function SubscriptionStatusCard({
  records,
  usageSummary,
  zh,
  onResume,
  resuming = false,
  mfaReady = true,
}: SubscriptionStatusCardProps) {
  const activeRecords = records.filter(isActiveSubscriptionRecord);
  const cancelingRecord = records.find(isCancelingStripeRecord);
  const activeStoreRecord = activeRecords.find(
    (record) => getStoreSubscriptionProvider(record.provider) !== null,
  );
  const activeStoreProvider = getStoreSubscriptionProvider(
    activeStoreRecord?.provider,
  );
  const currentPlan =
    usageSummary?.currentPlan?.assigned === true
      ? usageSummary.currentPlan
      : usageSummary?.defaultPlan;
  const assigned = usageSummary?.planAssignmentStatus === "assigned";
  const activeRecord = activeRecords[0];
  const subscriptionEnd =
    activeRecordEnd(activeRecord) || usageSummary?.periodEnd || null;
  const state = usageSummary?.networkAccessState;
  const statusTone =
    state === "paused" || state === "blocked" || usageSummary?.arrears
      ? "danger"
      : cancelingRecord
        ? "warning"
        : activeRecords.length > 0 || assigned
          ? "success"
          : "neutral";
  const statusLabel = subscriptionExpired(records, usageSummary)
    ? zh
      ? "订阅已到期"
      : "Subscription expired"
    : usageSummary?.networkAccessReason === "quota_exhausted"
      ? zh
        ? "额度已用尽 · 已暂停"
        : "Quota exhausted · Paused"
      : usageSummary?.networkAccessReason === "trial_exhausted"
        ? zh
          ? "体验流量已用尽 · 已暂停"
          : "Trial exhausted · Paused"
        : usageSummary?.networkAccessReason === "subscription_required"
          ? zh
            ? "暂无有效订阅 · 已暂停"
            : "Subscription required · Paused"
          : usageSummary?.networkAccessReason === "operator_paused"
            ? zh
              ? "管理员暂停"
              : "Operator paused"
            : usageSummary?.networkAccessReason === "billing_suspended"
              ? zh
                ? "账务暂停"
                : "Billing suspended"
              : state === "paused" || state === "blocked"
                ? networkAccessLabel(
                    state,
                    usageSummary?.networkAccessReason,
                    zh,
                  )
                : cancelingRecord
                  ? zh
                    ? "已安排到期取消"
                    : "Canceling at period end"
                  : activeRecords.length > 0 || assigned
                    ? zh
                      ? "正常"
                      : "Active"
                    : zh
                      ? "待分配"
                      : "Awaiting assignment";

  return (
    <XdsCard data-testid="subscription-status-card">
      <XdsCardHead
        title={zh ? "我的订阅" : "My subscriptions"}
        description={billingPolicy[zh ? "zh" : "en"].subscriptionSummary}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeStoreProvider ? (
              <XdsBadge tone="info">
                {storeProviderLabel(activeStoreProvider, zh)}
              </XdsBadge>
            ) : null}
            <XdsBadge tone={statusTone}>
              {cancelingRecord
                ? zh
                  ? "已安排到期取消"
                  : "Canceling at period end"
                : activeRecords.length > 0
                  ? `${activeRecords.length} ${zh ? "项有效" : "active"}`
                  : statusLabel}
            </XdsBadge>
          </div>
        }
      />
      <XdsCardBody>
        <div className="xds-grid xds-g-4" style={{ gap: 12 }}>
          <div className="xds-card xds-stat">
            <div className="xds-stat-label">
              {zh ? "当前套餐" : "Current plan"}
            </div>
            <div className="xds-stat-value inline-flex items-center gap-2">
              <MembershipTierMark plan={currentPlan} />
              {currentPlan?.displayName || "default"}
            </div>
            <div className="xds-stat-meta">
              {assigned
                ? `${zh ? "最大流量" : "Max"} ${planQuotaLabel(currentPlan, zh)}`
                : `${zh ? "默认额度参考" : "Default quota reference"} · ${planQuotaLabel(currentPlan, zh)}`}
            </div>
          </div>

          <div className="xds-card xds-stat">
            <div className="xds-stat-label">
              {zh ? "本期用量" : "Current usage"}
            </div>
            <div className="xds-stat-value">
              {formatBytes(
                usageSummary?.usedBytes ?? usageSummary?.totalBytes ?? 0,
              )}
            </div>
            <XdsMeter
              percent={
                currentPlan?.unlimited ? undefined : usageSummary?.usagePercent
              }
              label={zh ? "月度配额" : "Monthly quota"}
              className="xds-mt-12"
            />
            <div className="xds-stat-meta">
              {currentPlan?.unlimited
                ? zh
                  ? "无限制额度"
                  : "Unlimited quota"
                : `${zh ? "上限" : "Limit"} ${planQuotaLabel(currentPlan, zh)}`}
            </div>
          </div>

          <div className="xds-card xds-stat">
            <div className="xds-stat-label">
              <Clock3 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              {zh ? "有效期 / 重置" : "Validity / reset"}
            </div>
            <div className="xds-stat-value text-base">
              {subscriptionEnd ? formatDate(subscriptionEnd) : "—"}
            </div>
            <div className="xds-stat-meta">
              {usageSummary?.periodEnd
                ? `${zh ? "下次额度重置" : "Next quota reset"} ${formatDate(usageSummary.periodEnd)}`
                : zh
                  ? "由当前套餐周期决定"
                  : "Defined by the current plan cycle"}
            </div>
          </div>

          <div className="xds-card xds-stat">
            <div className="xds-stat-label">
              <History className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              {zh ? "历史记录" : "History"}
            </div>
            <div className="xds-stat-value">{records.length}</div>
            <div className="xds-stat-meta">
              {zh
                ? `有效 ${activeRecords.length} · 不会删除历史账单`
                : `${activeRecords.length} active · billing history is retained`}
            </div>
          </div>
        </div>

        <div className="xds-sec-row" style={{ marginTop: 16 }}>
          <div>
            <div className="xds-t-body-sm" style={{ fontWeight: 500 }}>
              {activeStoreProvider && !cancelingRecord
                ? storeProviderLabel(activeStoreProvider, zh)
                : statusLabel}
            </div>
            <p className="xds-t-caption" style={{ marginTop: 3 }}>
              {cancelingRecord
                ? zh
                  ? `当前订阅已安排在 ${formatDate(activeRecordEnd(cancelingRecord) || subscriptionEnd)} 结束后取消，到期前服务仍正常可用；如需继续使用，可随时重启开启自动续费。`
                  : `Your subscription is scheduled to cancel after ${formatDate(activeRecordEnd(cancelingRecord) || subscriptionEnd)}. Service remains active until then, and you can resume automatic renewal anytime before the period ends.`
                : activeStoreProvider
                  ? storeProviderManageHint(activeStoreProvider, zh)
                  : usageSummary?.networkAccessReason === "trial_exhausted"
                  ? zh
                    ? "5 GB 一次性体验流量已用尽，节点流量已暂停（控制台登录正常）。订阅任意付费套餐后立即恢复访问。"
                    : "Your one-time 5 GB trial allowance has been exhausted and traffic is paused (console sign-in remains active). Subscribe to a paid plan to restore access."
                  : usageSummary?.networkAccessReason ===
                      "subscription_required"
                    ? zh
                      ? "当前暂无有效付费订阅，节点流量已暂停（控制台登录正常）。选择套餐并完成订阅后自动开启流量。"
                      : "No active paid subscription; network traffic is paused (console sign-in remains active). Subscribe to reactivate access."
                    : usageSummary?.networkAccessReason === "quota_exhausted"
                      ? zh
                        ? "可通过升级套餐恢复；新套餐支付成功并生效后，按新额度恢复访问。配额续期或调整后也会自动恢复。"
                        : "Upgrade your plan to restore access once payment is confirmed and the new quota takes effect. Access also resumes after quota renewal or adjustment."
                      : assigned
                        ? billingPolicy[zh ? "zh" : "en"].assignedPlanHelp
                        : billingPolicy[zh ? "zh" : "en"].unassignedPlanHelp}
            </p>
          </div>
          {cancelingRecord?.externalId && onResume ? (
            <XdsButton
              variant="primary"
              size="sm"
              onClick={() => onResume(cancelingRecord.externalId!)}
              disabled={!mfaReady || resuming}
              style={{ flex: "none" }}
            >
              {resuming
                ? zh
                  ? "重启中…"
                  : "Resuming…"
                : zh
                  ? "重启开启订阅"
                  : "Resume subscription"}
            </XdsButton>
          ) : (
            <ShieldCheck
              className="h-4 w-4 text-[var(--text-tertiary)]"
              aria-hidden="true"
            />
          )}
        </div>
      </XdsCardBody>
    </XdsCard>
  );
}
