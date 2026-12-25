"use client";

import { useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";

import { XdsCard, XdsCardBody } from "@/components/ui/xds";

type AccountUsagePolicyNoticeProps = {
  zh: boolean;
  collapsible?: boolean;
  defaultOpen?: boolean;
};

export default function AccountUsagePolicyNotice({
  zh,
  collapsible = false,
  defaultOpen = false,
}: AccountUsagePolicyNoticeProps) {
  const [open, setOpen] = useState(defaultOpen);

  const title = zh
    ? "账号、试用与跨端订阅说明"
    : "Account, Trial & Cross-Platform Subscription Notes";

  const summary = zh
    ? "自建配置永久免费 · 商店订阅请用国际版账号 · 试用 3 天或 5.00 GB · 跨五端自动同步"
    : "Self-hosted free · Use non-CN store accounts · Trial 3 days or 5.00 GB · Auto-syncs across 5 platforms";

  const items = zh
    ? [
        {
          label: "自建配置：",
          text: "导入自建配置永久免费、无需登录。",
        },
        {
          label: "账号与商店区域：",
          text: "请使用邮箱账号登录与管理，切勿绑定中国大陆区商店账号（App Store 订阅请使用国际版 / 非中国大陆 Apple 账户）。",
        },
        {
          label: "试用规则：",
          text: "试用账号限 3 天或 5.00 GB（十进制 5,000,000,000 bytes），任一达到即清零剩余流量并暂停托管配置，开通订阅后恢复（不影响自建配置）。",
        },
        {
          label: "跨端同步：",
          text: "任一端订阅都会绑定到你的 accounts.svc.plus 邮箱并跨 iOS / macOS / Android / Windows / Linux 自动同步，无需重复订阅。",
        },
      ]
    : [
        {
          label: "Self-hosted configs: ",
          text: "Importing self-hosted configs is always free and does not require signing in.",
        },
        {
          label: "Account & store region: ",
          text: "Manage your account by email and do not bind a Mainland China store account (for App Store subscriptions, use an international / non-Mainland China Apple account).",
        },
        {
          label: "Trial policy: ",
          text: "Trial accounts are limited to 3 days or 5.00 GB (decimal 5,000,000,000 bytes), whichever comes first. Reaching either limit clears remaining traffic to zero and pauses managed configuration; subscribing restores access (self-hosted configs are unaffected).",
        },
        {
          label: "Cross-platform sync: ",
          text: "Any subscription binds to your accounts.svc.plus email and syncs automatically across iOS, macOS, Android, Windows, and Linux with no duplicate subscription needed.",
        },
      ];

  const expanded = !collapsible || open;

  return (
    <XdsCard
      className="border border-slate-200/80 dark:border-slate-800"
      aria-labelledby="account-usage-policy-notice-title"
    >
      <XdsCardBody className="px-3.5 py-2.5 sm:px-4">
        {collapsible ? (
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 text-left"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
          >
            <div className="flex min-w-0 items-center gap-2">
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              <span
                id="account-usage-policy-notice-title"
                className="sr-only"
              >
                {title}
              </span>
              <span className="truncate text-xs text-[var(--color-text-muted)]">
                {summary}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--color-primary)]">
              {open
                ? zh
                  ? "收起说明"
                  : "Hide details"
                : zh
                  ? "展开说明"
                  : "Details"}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]"
              aria-hidden="true"
            />
            <h2
              id="account-usage-policy-notice-title"
              className="text-xs font-semibold text-[var(--color-heading)]"
            >
              {title}
            </h2>
          </div>
        )}

        {expanded ? (
          <ul
            className={`grid grid-cols-1 gap-x-6 gap-y-1 text-xs leading-5 text-[var(--color-text-muted)] md:grid-cols-2 ${
              collapsible
                ? "mt-2.5 border-t border-[color:var(--color-surface-border)] pt-2.5"
                : "mt-2"
            }`}
          >
            {items.map((item) => (
              <li key={item.label} className="min-w-0">
                <span className="font-medium text-[var(--color-heading)]">
                  {item.label}
                </span>
                {item.text}
              </li>
            ))}
          </ul>
        ) : null}
      </XdsCardBody>
    </XdsCard>
  );
}
