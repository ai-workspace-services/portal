"use client";

import Image from "next/image";
import Link from "next/link";
import BoundaryLink from "@/components/common/BoundaryLink";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ComponentType } from "react";

import {
  Activity,
  ChevronDown,
  CreditCard,
  History,
  LayoutGrid,
  Package,
  Server,
  Settings2,
  ShieldAlert,
  UserCircle2,
  type LucideIcon,
} from "lucide-react";
import { XWorkLogoMark } from "@/components/icons/brand";
import {
  isSidebarItemAllowed,
  resolveSurfaceManifest,
} from "@/config/surface-manifests";
import { usePublicNavigation } from "@/lib/use-public-navigation";

import { getExtensionRegistry } from "@extensions/loader";
import { useLanguage } from "@i18n/LanguageProvider";
import { translations } from "@i18n/translations";
import { resolveAccess } from "@lib/accessControl";
import { cn } from "@lib/utils";
import { useUserStore } from "@lib/userStore";
import operationsContent from "@/data/content/operations.json";

const registry = getExtensionRegistry();
const PlaceholderIcon: ComponentType<{ className?: string }> = () => null;

interface NavItem {
  id?: string;
  href: string;
  label: string;
  description: string;
  Icon: ComponentType<{ className?: string }> | LucideIcon;
  disabled: boolean;
}

interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

function isActive(pathname: string, href: string) {
  if (href === "/panel" || href === "/panel/operations") {
    return pathname === "/panel";
  }
  if (href === "/panel/ops") {
    return pathname === "/panel/ops";
  }
  return pathname.startsWith(href);
}

export interface PanelSidebarContentProps {
  onNavigate?: () => void;
  collapsed?: boolean;
}

/**
 * /panel 左侧导航 —— 结构由扩展注册表驱动（section/order/guard/featureFlag
 * 全部来自 modules/extensions/builtin/*），这里只负责渲染。视觉迁移自
 * design-system/02-user-center.html：单行 nav-item（图标 + 标签，描述文字
 * 收进 title 提示），.xds-nav-* 系列类见 app/xds.css 的 Console shell 分区。
 */
const SUBSCRIPTION_SECTIONS = [
  { key: "overview", href: "/panel/subscription", Icon: LayoutGrid, zh: "我的订阅", en: "My subscription" },
  { key: "plans", href: "/panel/subscription?section=plans", Icon: Package, zh: "选择套餐", en: "Choose a plan" },
  { key: "usage", href: "/panel/subscription?section=usage", Icon: Activity, zh: "用量明细", en: "Usage detail" },
  { key: "records", href: "/panel/subscription?section=records", Icon: History, zh: "订阅记录", en: "Records" },
  { key: "manage", href: "/panel/subscription?section=manage", Icon: ShieldAlert, zh: "退款与取消", en: "Refunds & cancel" },
] as const;

const SUBSCRIPTION_SECTION_EVENT = "xconnect:subscription-section-change";

function readSubscriptionSection(): string {
  if (typeof window === "undefined") {
    return "overview";
  }
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("section");
  if (raw && SUBSCRIPTION_SECTIONS.some((s) => s.key === raw)) {
    return raw;
  }
  if (params.get("view") === "records") {
    return "records";
  }
  return "overview";
}

export function PanelSidebarContent({
  onNavigate,
  collapsed = false,
}: PanelSidebarContentProps) {
  const pathname = usePathname();
  const { language } = useLanguage();
  const { host } = usePublicNavigation();
  const surfaceManifest = useMemo(() => resolveSurfaceManifest(host), [host]);
  const user = useUserStore((state) => state.user);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [subscriptionSection, setSubscriptionSection] = useState<string>("overview");

  useEffect(() => {
    const sync = () => setSubscriptionSection(readSubscriptionSection());
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener(SUBSCRIPTION_SECTION_EVENT, sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener(SUBSCRIPTION_SECTION_EVENT, sync);
    };
  }, [pathname]);
  const copy = translations[language].userCenter;
  const operationsCopy: Record<string, string> = operationsContent[language].ui;
  const operationsLabels: Record<string, string> = {
    platformOperations: operationsCopy.menuOverview,
    platformOperationsReleases: operationsCopy.menuReleases,
    platformOperationsEnvironments: operationsCopy.menuEnvironments,
    platformOperationsAudit: operationsCopy.menuAudit,
    platformOperationsVault: operationsCopy.menuVault,
  };

  const navSections = useMemo<NavSection[]>(() => {
    return registry.sidebar
      .map((section) => {
        const items = section.items
          .map((item) => {
            const { route } = item;
            if (!isSidebarItemAllowed(surfaceManifest, route.id)) {
              return null;
            }
            const guardResult = route.guard
              ? resolveAccess(user, route.guard)
              : { allowed: true };
            const requiresRole = Boolean(route.guard?.roles?.length);
            if (requiresRole && !guardResult.allowed) {
              return null;
            }

            const disabledByGuard = !requiresRole && !guardResult.allowed;
            const disabled = item.disabled || disabledByGuard;

            const Icon = route.icon ?? PlaceholderIcon;

            return {
              id: route.id,
              href: route.path,
              label: route.label,
              description: route.description ?? "",
              Icon,
              disabled,
            };
          })
          .filter((value) => Boolean(value)) as NavItem[];

        if (
          isSidebarItemAllowed(surfaceManifest, "gateway") &&
          section.id === "admin" &&
          resolveAccess(user, {
            requireLogin: true,
            roles: ["admin", "operator"],
          }).allowed
        ) {
          const gatewayItem: NavItem = {
            id: "gateway",
            href: "/panel/gateway",
            label: language === "zh" ? "Gateway 分组" : "Gateway Groups",
            description:
              language === "zh"
                ? "查看与管理 XConnect Gateway 网关节点分组"
                : "Inspect and manage XConnect Gateway groups",
            Icon: Server,
            disabled: false,
          };
          const agentsIndex = items.findIndex((item) => item.id === "agents");
          if (agentsIndex >= 0) {
            items.splice(agentsIndex + 1, 0, gatewayItem);
          } else {
            items.unshift(gatewayItem);
          }
        }

        if (items.length === 0) {
          return null;
        }

        return {
          id: section.id,
          title: section.title,
          items,
        };
      })
      .filter((value) => Boolean(value)) as NavSection[];
  }, [language, surfaceManifest, user]);

  const primarySections = navSections.filter(
    (section) => section.id !== "infra",
  );
  const resourceSections = navSections.filter(
    (section) => section.id === "infra",
  );
  const advancedLabel =
    language === "zh" ? "用户高级配置选型" : "Advanced configuration";
  const advancedDescription =
    language === "zh"
      ? "部署、资源、密钥与可观测性"
      : "Deployments, resources, keys, and observability";

  const sectionLabel = (section: NavSection) =>
    section.id === "platform-operations"
      ? operationsCopy.menuSection
      : copy.sections[section.id as keyof typeof copy.sections] ||
        section.title;

  const itemLabel = (item: NavItem) =>
    (item.id && operationsLabels[item.id]) ||
    (item.id && copy.items[item.id as keyof typeof copy.items]) ||
    item.label;

  const renderItem = (item: NavItem) => {
    const active = isActive(pathname, item.href);
    const label = itemLabel(item);
    const tooltip = item.description ? `${label} · ${item.description}` : label;

    const inner = (
      <>
        <item.Icon className="xds-ico" aria-hidden="true" />
        <span className="xds-nav-item-label truncate">{label}</span>
      </>
    );

    if (item.disabled) {
      return (
        <div
          key={item.href}
          className="xds-nav-item xds-is-disabled select-none"
          title={tooltip}
          aria-disabled="true"
        >
          {inner}
        </div>
      );
    }

    const isSubscriptionItem = item.id === "subscription" && !collapsed;
    const onSubscriptionPage = pathname.startsWith("/panel/subscription");

    return (
      <div key={item.href}>
        <Link
          href={item.href}
          onClick={() => {
            if (isSubscriptionItem) {
              setSubscriptionSection("overview");
              window.dispatchEvent(new Event(SUBSCRIPTION_SECTION_EVENT));
            }
            onNavigate?.();
          }}
          title={tooltip}
          className={cn(
            "xds-nav-item",
            active && !isSubscriptionItem && "xds-is-active",
            active && isSubscriptionItem && subscriptionSection === "overview" && "xds-is-active",
          )}
        >
          {inner}
        </Link>
        {isSubscriptionItem ? (
          <div className="mt-0.5 ml-3 border-l border-[color:var(--color-surface-border)] pl-2 space-y-0.5">
            {SUBSCRIPTION_SECTIONS.map((sub) => {
              const subActive =
                onSubscriptionPage && subscriptionSection === sub.key;
              const subLabel = language === "zh" ? sub.zh : sub.en;
              return (
                <Link
                  key={sub.key}
                  href={sub.href}
                  onClick={() => {
                    setSubscriptionSection(sub.key);
                    window.dispatchEvent(new Event(SUBSCRIPTION_SECTION_EVENT));
                    onNavigate?.();
                  }}
                  className={cn(
                    "xds-nav-item text-[13px] min-h-[34px]",
                    subActive && "xds-is-active",
                  )}
                >
                  <sub.Icon className="xds-ico" aria-hidden="true" />
                  <span className="xds-nav-item-label truncate">
                    {subLabel}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  };

  const renderSection = (section: NavSection) => (
    <div key={section.id} className="xds-nav-group">
      <div className="xds-nav-label">{sectionLabel(section)}</div>
      {section.items.map(renderItem)}
    </div>
  );

  return (
    <>
      <BoundaryLink
        href="/"
        className="xds-sidebar-brand block hover:opacity-85 transition-opacity"
        title={language === "zh" ? "返回主页" : "Back to homepage"}
      >
        <span className="xds-logo-mark p-0.5 bg-transparent">
          {surfaceManifest.brandMarkSrc ? (
            <Image
              src={surfaceManifest.brandMarkSrc}
              alt=""
              width={24}
              height={24}
              className="w-full h-full rounded-[inherit] object-cover"
              aria-hidden="true"
            />
          ) : (
            <XWorkLogoMark className="w-full h-full" aria-hidden="true" />
          )}
        </span>
        <div className="xds-sidebar-brand-text min-w-0">
          <div
            className="xds-t-body-sm"
            style={{ fontWeight: "var(--fw-semibold)" }}
          >
            {surfaceManifest.brandName}
          </div>
          <div className="xds-t-caption">{copy.overview.heading}</div>
        </div>
      </BoundaryLink>

      <nav className="xds-sidebar-nav">
        {primarySections.map(renderSection)}

        {resourceSections.length > 0 ? (
          <div className="xds-nav-group">
            <button
              type="button"
              onClick={() => setAdvancedOpen((value) => !value)}
              aria-expanded={advancedOpen}
              aria-controls="panel-advanced-configuration"
              title={`${advancedLabel} · ${advancedDescription}`}
              className="xds-nav-item w-full"
            >
              <Settings2 className="xds-ico" aria-hidden="true" />
              <span className="xds-nav-item-label truncate">
                {advancedLabel}
              </span>
              <ChevronDown
                className={cn(
                  "xds-ico xds-caret",
                  advancedOpen && "xds-is-open",
                )}
                aria-hidden="true"
              />
            </button>
            {advancedOpen ? (
              <div id="panel-advanced-configuration" className="mt-1">
                {resourceSections.flatMap((section) =>
                  section.items.map(renderItem),
                )}
              </div>
            ) : null}
          </div>
        ) : null}
      </nav>

      <div className="xds-sidebar-foot">
        {isSidebarItemAllowed(surfaceManifest, "ops-accounts") &&
        resolveAccess(user, {
          requireLogin: true,
          roles: ["admin", "operator"],
        }).allowed ? (
          <Link
            href="/panel/ops/accounts"
            onClick={onNavigate}
            className="xds-btn xds-btn-primary xds-btn-block"
            title={language === "zh" ? "账号处置台" : "Account Triage"}
          >
            <UserCircle2 className="xds-ico" aria-hidden="true" />
            <span className="xds-nav-item-label">
              {language === "zh" ? "账号处置台" : "Account Triage"}
            </span>
          </Link>
        ) : (
          <Link
            href="/panel/subscription"
            onClick={onNavigate}
            className="xds-btn xds-btn-primary xds-btn-block"
            title={language === "zh" ? "订阅方案" : "Subscription"}
          >
            <CreditCard className="xds-ico" aria-hidden="true" />
            <span className="xds-nav-item-label">
              {language === "zh" ? "订阅方案" : "Subscription"}
            </span>
          </Link>
        )}
      </div>
    </>
  );
}
