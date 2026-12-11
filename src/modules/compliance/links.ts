export type SupportedLang = "zh" | "en";

export type ComplianceLinkItem = {
  id: "privacy" | "terms" | "support" | "account-deletion" | "contact";
  href: string;
  label: Record<SupportedLang, string>;
};

export type EntryLinkItem = {
  id: "prices" | "download" | "panel";
  href: string;
  label: Record<SupportedLang, string>;
};

export const COMPLIANCE_LINKS: readonly ComplianceLinkItem[] = [
  {
    id: "privacy",
    href: "/privacy",
    label: { zh: "隐私政策", en: "Privacy Policy" },
  },
  {
    id: "terms",
    href: "/terms",
    label: { zh: "服务条款", en: "Terms of Service" },
  },
  {
    id: "support",
    href: "/support",
    label: { zh: "技术支持", en: "Support" },
  },
  {
    id: "account-deletion",
    href: "/account-deletion",
    label: { zh: "账号删除", en: "Account Deletion" },
  },
  {
    id: "contact",
    href: "/contact",
    label: { zh: "联系我们", en: "Contact Us" },
  },
];

export const XCONNECT_ENTRY_LINKS: readonly EntryLinkItem[] = [
  {
    id: "prices",
    href: "/prices",
    label: { zh: "定价与套餐", en: "Pricing" },
  },
  {
    id: "download",
    href: "/download?product=xconnect",
    label: { zh: "客户端下载", en: "Download" },
  },
  {
    id: "panel",
    href: "/panel",
    label: { zh: "用户中心", en: "User Center" },
  },
];

export function getComplianceLinks(lang: SupportedLang): Array<{ id: string; href: string; label: string }> {
  return COMPLIANCE_LINKS.map((item) => ({
    id: item.id,
    href: item.href,
    label: item.label[lang],
  }));
}

export function getXConnectEntryLinks(lang: SupportedLang): Array<{ id: string; href: string; label: string }> {
  return XCONNECT_ENTRY_LINKS.map((item) => ({
    id: item.id,
    href: item.href,
    label: item.label[lang],
  }));
}
