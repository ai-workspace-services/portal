import type { SupportedLang } from "./links";

export type DeletionSection = {
  title: string;
  body?: string[];
  bullets?: string[];
};

export type AccountDeletionCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  updated: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  sections: DeletionSection[];
  contactTitle: string;
  contactBody: string;
};

export const ACCOUNT_DELETION_COPY: Record<SupportedLang, AccountDeletionCopy> = {
  zh: {
    eyebrow: "账号与数据删除说明 · XWork Technologies LLC",
    title: "账号与数据删除（Account & Data Deletion）",
    subtitle:
      "适用于 XConnect、XWorkmate 及 Console（xconnect.svc.plus / console.svc.plus / xworktech.com）。本页面无需登录即可查阅，说明如何发起账号删除以及对应的数据清理与法定留存范围。",
    updated: "最后更新：2026年12月10日",
    primaryCta: { label: "前往用户中心发起删除", href: "/panel/account" },
    secondaryCta: { label: "查看隐私政策", href: "/privacy" },
    sections: [
      {
        title: "1. 如何在应用内或网页端删除账号",
        body: [
          "您可以通过以下任一方式发起永久删除账号请求：",
        ],
        bullets: [
          "网页端自助删除：登录用户中心（/panel/account），进入「账号与安全」→「删除账号（Delete Account）」，完成二次确认后提交。",
          "客户端内删除：在 XConnect 或 XWorkmate 客户端「设置 → 账号 → 删除账号」中直接发起删除流程。",
          "邮件协助删除：若您无法登录，请使用注册邮箱发送主题为「Account Deletion Request」的邮件至 support@xworktech.com，我们将在验证身份后 7 个工作日内处理。",
        ],
      },
      {
        title: "2. 删除后将被清除的数据",
        body: [
          "账号删除请求生效后，我们将在 30 天内永久删除或匿名化以下与您身份关联的数据：",
        ],
        bullets: [
          "账号基础资料（邮箱、用户名、密码哈希、MFA 绑定信息及登录会话令牌）。",
          "跨设备同步的个人配置、工作区元数据与节点授权凭据（同步吊销生效）。",
          "XConnect 客户端本地连接状态与统计缓存可通过卸载客户端或清除应用数据立即移除；我们不留存浏览历史、URL 或 DNS 查询载荷。",
        ],
      },
      {
        title: "3. 依法或因财务对账需短期/法定留存的数据",
        body: [
          "出于税务合规、反欺诈与支付争议处理需要，以下最小化记录可能按法定年限留存，且不再用于任何营销或业务推送：",
        ],
        bullets: [
          "通过 Stripe（HK Entity Inc / US Entity LLC）产生的发票编号、交易金额、币种、订阅状态与对账流水记录。",
          "安全审计与反滥用风控日志中的不可逆脱敏摘要。",
        ],
      },
    ],
    contactTitle: "支持与隐私联系",
    contactBody:
      "如在删除账号过程中遇到任何问题，或需要导出个人数据副本，请联系 XWork Technologies LLC 支持团队：",
  },
  en: {
    eyebrow: "Account & Data Deletion · XWork Technologies LLC",
    title: "Account & Data Deletion",
    subtitle:
      "Applies to XConnect, XWorkmate, and Console (xconnect.svc.plus / console.svc.plus / xworktech.com). This public page explains how to request account deletion, what data is erased, and what minimal records are retained for legal compliance.",
    updated: "Last Updated: December 10, 2026",
    primaryCta: { label: "Open Account Settings to Delete", href: "/panel/account" },
    secondaryCta: { label: "Read Privacy Policy", href: "/privacy" },
    sections: [
      {
        title: "1. How to Request Account Deletion",
        body: ["You may permanently delete your account through any of the following methods:"],
        bullets: [
          "Web Self-Service: Sign in to the User Center (/panel/account), open Account & Security → Delete Account, and confirm your request.",
          "In-App Deletion: Open Settings → Account → Delete Account inside the XConnect or XWorkmate application.",
          "Email Request: If you cannot sign in, email support@xworktech.com from your registered address with the subject \"Account Deletion Request\"; we will process it within 7 business days after ownership verification.",
        ],
      },
      {
        title: "2. Data Erased Upon Deletion",
        body: [
          "Once confirmed, the following personal and account-linked data is permanently deleted or irreversibly anonymized within 30 days:",
        ],
        bullets: [
          "Account identity records (email address, username, password hash, MFA bindings, and active session tokens).",
          "Synced workspace metadata, device enrollments, and proxy access credentials (revoked immediately).",
          "Local client connection state and cached metrics can be cleared immediately by uninstalling the app; we never log browsing history, URLs, or DNS query payloads.",
        ],
      },
      {
        title: "3. Data Retained for Legal & Billing Compliance",
        body: [
          "To satisfy tax accounting, fraud prevention, and payment dispute obligations, minimal non-marketing records may be retained for the statutory period:",
        ],
        bullets: [
          "Stripe invoice identifiers, transaction amounts, currency, and reconciliation records associated with HK Entity Inc or US Entity LLC.",
          "Irreversibly redacted security and abuse-prevention audit entries.",
        ],
      },
    ],
    contactTitle: "Support & Privacy Contact",
    contactBody:
      "If you need assistance deleting your account or exporting your data, please contact XWork Technologies LLC:",
  },
};
