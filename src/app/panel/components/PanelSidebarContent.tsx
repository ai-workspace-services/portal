"use client";

import Image from "next/image";
import Link from "next/link";
import BoundaryLink from "@/components/common/BoundaryLink";
import { usePathname } from "next/navigation";
import { useMemo, useState, type ComponentType } from "react";

import {
  ChevronDown,
  Plus,
  Server,
  Settings2,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { XWorkLogoMark } from "@/components/icons/brand";
import { resolveHostProfile } from "@/lib/seoHostPolicy";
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

// Keep xconnect.svc.plus focused on XConnect-essential routes without mutating
// capabilities.generated.ts or trimming console.svc.plus / xworkmate surfaces.
const XCONNECT_SIDEBAR_ITEM_IDS = new Set([
  "dashboard",
  "subscription",
  "ldp",
  "appearance",
]);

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
export function PanelSidebarContent({
  onNavigate,
  collapsed = false,
}: PanelSidebarContentProps) {
  const pathname = usePathname();
  const { language } = useLanguage();
  const { host } = usePublicNavigation();
  const isXConnectSurface = resolveHostProfile(host) === "xconnect";
  const user = useUserStore((state) => state.user);
  const [advancedOpen, setAdvancedOpen] = useState(false);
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
            if (
              isXConnectSurface &&
              (!route.id || !XCONNECT_SIDEBAR_ITEM_IDS.has(route.id))
            ) {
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
          !isXConnectSurface &&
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
  }, [isXConnectSurface, language, user]);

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

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        title={tooltip}
        className={cn("xds-nav-item", active && "xds-is-active")}
      >
        {inner}
      </Link>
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
          {isXConnectSurface ? (
            <Image
              src="/marketing/xconnect/brand-mark.png"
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
            {isXConnectSurface ? "XConnect" : "XWorkmate"}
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
        <button
          type="button"
          className="xds-btn xds-btn-primary xds-btn-block"
          title={language === "zh" ? "创建项目" : "New Project"}
        >
          <Plus className="xds-ico" aria-hidden="true" />
          <span className="xds-nav-item-label">
            {language === "zh" ? "创建项目" : "New Project"}
          </span>
        </button>
      </div>
    </>
  );
}
