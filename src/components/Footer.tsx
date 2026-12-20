"use client";

import { Moon, Sun } from "lucide-react";

import { usePublicNavigation } from "@/lib/use-public-navigation";
import BoundaryLink from "@/components/common/BoundaryLink";
import { XWorkLogoMark } from "@/components/icons/brand";
import LanguageToggle from "@/components/LanguageToggle";
import AiResourceLinks from "@/components/marketing/AiResourceLinks";
import { publicDiscovery } from "@/data/content/public-discovery";
import { useLanguage } from "@/i18n/LanguageProvider";
import { COMPANY_GITHUB_URL, COMPANY_LEGAL_NAME } from "@/lib/company";
import { useThemeStore } from "@components/theme";

type FooterColumn = {
  title: string;
  items: Array<{ label: string; href: string }>;
};

export type FooterProps = {
  brand?: string;
  catalogMode?: boolean;
};

const COLUMNS: Record<"zh" | "en", FooterColumn[]> = {
  zh: [
    {
      title: "产品",
      items: [
        { label: "XWorkmate", href: "/products/xworkmate" },
        { label: "XConnect", href: "/products/xconnect" },
        { label: "XConnect Zero", href: "/products/xconnect-zero" },
        { label: "开放平台 Open Platform", href: "/products/open-platform" },
        { label: "AI Workspace", href: "/products/ai-workspace" },
      ],
    },
    {
      title: "资源",
      items: [
        { label: "下载", href: "/download" },
        { label: "定价", href: "/prices" },
        { label: "帮助与支持", href: "/support" },
      ],
    },
    {
      title: "账户",
      items: [
        { label: "用户中心", href: "/panel" },
        { label: "订阅与配额", href: "/panel/subscription" },
        { label: "账单", href: "/panel/billing" },
        { label: "安全设置", href: "/panel/account" },
      ],
    },
    {
      title: "公司与合规",
      items: [
        { label: "关于", href: "/about" },
        { label: "联系我们", href: "/contact" },
        { label: "隐私政策", href: "/privacy" },
        { label: "服务条款", href: "/terms" },
        { label: "账号删除", href: "/account-deletion" },
      ],
    },
  ],
  en: [
    {
      title: "Products",
      items: [
        { label: "XWorkmate", href: "/products/xworkmate" },
        { label: "XConnect", href: "/products/xconnect" },
        { label: "XConnect Zero", href: "/products/xconnect-zero" },
        { label: "Open Platform", href: "/products/open-platform" },
        { label: "AI Workspace", href: "/products/ai-workspace" },
      ],
    },
    {
      title: "Resources",
      items: [
        { label: "Download", href: "/download" },
        { label: "Pricing", href: "/prices" },
        { label: "Help & support", href: "/support" },
      ],
    },
    {
      title: "Account",
      items: [
        { label: "User center", href: "/panel" },
        { label: "Subscription", href: "/panel/subscription" },
        { label: "Billing", href: "/panel/billing" },
        { label: "Security", href: "/panel/account" },
      ],
    },
    {
      title: "Company & Legal",
      items: [
        { label: "About", href: "/about" },
        { label: "Contact", href: "/contact" },
        { label: "Privacy", href: "/privacy" },
        { label: "Terms", href: "/terms" },
        { label: "Account Deletion", href: "/account-deletion" },
      ],
    },
  ],
};

const TAGLINE = {
  zh: "打造开放的 AI 工作空间（XWorkmate）、跨端 AI 连接（XConnect）、零信任互联（XConnect Zero）与自建平台方案（Open Platform）。",
  en: "Building XWorkmate (AI workspace), XConnect (AI connectivity), XConnect Zero (zero-trust overlay), and Open Platform.",
};

export default function Footer({
  brand = "XWork Technologies",
  catalogMode = false,
}: FooterProps) {
  const isDark = useThemeStore((state) => state.isDark);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const { home, consoleOrigin } = usePublicNavigation();
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "zh";
  const toggleLabel =
    lang === "zh"
      ? isDark
        ? "切换为浅色主题"
        : "切换为深色主题"
      : isDark
        ? "Switch to light theme"
        : "Switch to dark theme";

  const columns: FooterColumn[] = catalogMode
    ? [
        {
          title: publicDiscovery.overview.productsLabel[lang],
          items: ["xworkmate", "xconnect", "ai-workspace"].map((slug) => {
            const product = publicDiscovery.products.find(
              (item) => item.slug === slug,
            )!;
            return { label: product.name[lang], href: `/products/${slug}` };
          }),
        },
        {
          title: publicDiscovery.overview.solutionLabel[lang],
          items: publicDiscovery.products
            .filter((item) => item.kind === "solution")
            .map((item) => ({
              label: item.name[lang],
              href: `/products/${item.slug}`,
            })),
        },
        COLUMNS[lang][1],
        COLUMNS[lang][3],
      ]
    : COLUMNS[lang];

  return (
    <footer className="border-t border-surface-border bg-background/95 text-text-muted">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]">
          <div className="col-span-2 lg:col-span-1">
            <BoundaryLink
              href={home}
              className="inline-flex items-center gap-2.5 text-base font-semibold text-heading transition-colors hover:text-primary"
            >
              <XWorkLogoMark className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>{brand}</span>
            </BoundaryLink>
            <p className="mt-3 max-w-[26ch] text-xs leading-6 text-text-muted">
              {catalogMode
                ? publicDiscovery.overview.footerTagline[lang]
                : TAGLINE[lang]}
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title} className="space-y-3">
              <h5 className="text-xs font-semibold tracking-wide text-heading">
                {column.title}
              </h5>
              <ul className="space-y-2.5 text-sm">
                {column.items.map((item) => (
                  <li key={`${item.href}-${item.label}`}>
                    <BoundaryLink
                      href={
                        consoleOrigin && item.href.startsWith("/panel")
                          ? consoleOrigin + item.href
                          : item.href
                      }
                      className="text-text-muted transition-colors hover:text-heading"
                    >
                      {item.label}
                    </BoundaryLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="my-8 border-t border-surface-border" />

        <AiResourceLinks language={lang} />

        <div
          data-testid="company-identity"
          className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-text-muted"
        >
          <span>
            © {new Date().getFullYear()} {COMPANY_LEGAL_NAME} · xworktech.com
          </span>
          <div className="flex items-center gap-3">
            <LanguageToggle size="sm" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={toggleLabel}
              title={toggleLabel}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-surface-border bg-surface text-text-muted transition-colors hover:text-heading"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <a
              href={COMPANY_GITHUB_URL}
              className="transition-colors hover:text-heading"
            >
              GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
