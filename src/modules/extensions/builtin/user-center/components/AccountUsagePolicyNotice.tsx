"use client";

import { ShieldCheck } from "lucide-react";

import { XdsCard, XdsCardBody } from "@/components/ui/xds";

type AccountUsagePolicyNoticeProps = {
  zh: boolean;
};

export default function AccountUsagePolicyNotice({
  zh,
}: AccountUsagePolicyNoticeProps) {
  const title = zh
    ? "账号、试用与跨端订阅说明"
    : "Account, Trial & Cross-Platform Subscription Notes";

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

  return (
    <XdsCard
      className="border border-slate-200/80 dark:border-slate-800"
      aria-labelledby="account-usage-policy-notice-title"
    >
      <XdsCardBody className="space-y-2 px-3.5 py-3 sm:px-4 sm:py-3">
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
        <ul className="grid grid-cols-1 gap-x-6 gap-y-1 text-xs leading-5 text-[var(--color-text-muted)] md:grid-cols-2">
          {items.map((item) => (
            <li key={item.label} className="min-w-0">
              <span className="font-medium text-[var(--color-heading)]">
                {item.label}
              </span>
              {item.text}
            </li>
          ))}
        </ul>
      </XdsCardBody>
    </XdsCard>
  );
}
