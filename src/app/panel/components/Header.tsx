"use client";

import { useEffect, useRef, useState } from "react";
import BoundaryLink from "@/components/common/BoundaryLink";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  UserRoundX,
} from "lucide-react";

import { usePublicNavigation } from "@/lib/use-public-navigation";
import { hasPublicUserEmail } from "@lib/publicUserIdentity";
import { useUserStore } from "@lib/userStore";
import type { UserRole } from "@lib/userStore";
import { useLanguage } from "@i18n/LanguageProvider";
import { translations } from "@i18n/translations";
import LanguageToggle from "@components/LanguageToggle";
import Breadcrumbs from "./Breadcrumbs";

const FREE_GROUP = "segment:quota:free-5gb";

const ROLE_BADGES: Record<UserRole, { label: string; className: string }> = {
  user: {
    label: "User",
    className:
      "bg-[var(--color-accent-muted)] text-[var(--color-accent-foreground)]",
  },
  operator: {
    label: "Operator",
    className:
      "bg-[var(--color-success-muted)] text-[var(--color-success-foreground)]",
  },
  admin: {
    label: "Admin",
    className: "bg-[var(--color-primary-muted)] text-[var(--color-primary)]",
  },
};

interface HeaderProps {
  onMenu: () => void;
  onCollapse?: () => void;
  isCollapsed?: boolean;
}

function resolveAccountInitial(input?: string | null) {
  if (!input) {
    return "?";
  }

  const normalized = input.trim();
  if (!normalized) {
    return "?";
  }

  return normalized.charAt(0).toUpperCase();
}

export default function Header({
  onMenu,
  onCollapse,
  isCollapsed,
}: HeaderProps) {
  const { language } = useLanguage();
  const zh = language === "zh";
  const { home } = usePublicNavigation();
  const navCopy = translations[language].nav.account;
  const user = useUserStore((state) => state.user);
  const logout = useUserStore((state) => state.logout);
  const isLoading = useUserStore((state) => state.isLoading);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<"logout" | "cancel" | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const role: UserRole = user?.role ?? "user";
  const badge = ROLE_BADGES[role];
  const shouldRenderPublicEmail = hasPublicUserEmail({
    email: user?.email,
    role,
  });
  const accountLabel =
    user?.name ??
    user?.username ??
    (shouldRenderPublicEmail ? user?.email : undefined) ??
    navCopy.title;
  const accountInitial = resolveAccountInitial(accountLabel);
  const statusBadge = isLoading
    ? zh
      ? "同步中"
      : "Syncing"
    : zh
      ? ({ user: "用户", operator: "运营", admin: "管理员" }[role] ??
        badge.label)
      : badge.label;
  const badgeClasses = isLoading
    ? "bg-[var(--color-surface-muted)] text-[var(--color-text-subtle)] opacity-70"
    : badge.className;
  const canCancelFreeAccount = Boolean(
    user?.groups?.includes(FREE_GROUP) && !user.isAdmin,
  );

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setActionError(null);
    setBusyAction("logout");
    try {
      await logout();
      window.location.assign("/login");
    } catch {
      setActionError(zh ? "退出失败，请重试" : "Sign out failed. Please retry.");
      setBusyAction(null);
    }
  };

  const handleCancelAccount = async () => {
    if (
      !canCancelFreeAccount ||
      !window.confirm(
        zh
          ? "确认注销 Free 账户吗？账户会停用，但记录保留，可由管理员恢复。"
          : "Cancel this Free account? It will be disabled, not deleted, and an administrator can recover it.",
      )
    ) {
      return;
    }
    setActionError(null);
    setBusyAction("cancel");
    try {
      const response = await fetch("/api/auth/account", {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
        };
        throw new Error(
          payload.error ??
            payload.message ??
            (zh ? "注销失败，请稍后重试" : "Could not cancel account"),
        );
      }
      await logout();
      window.location.assign("/");
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : zh
            ? "注销失败，请稍后重试"
            : "Could not cancel account",
      );
      setBusyAction(null);
    }
  };

  return (
    <header className="sticky top-0 z-30 overflow-visible border-b border-[color:var(--color-surface-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text)] shadow-[var(--shadow-soft)] backdrop-blur-xl transition-colors">
      <div className="flex items-center justify-between px-3 py-2.5 sm:px-4 md:px-5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <button
            type="button"
            className="tactile-button tactile-button-soft shrink-0 gap-2 px-3 text-caption font-medium text-[var(--color-text-subtle)] md:hidden"
            onClick={onMenu}
            aria-label={zh ? "切换导航菜单" : "Toggle navigation menu"}
          >
            <Menu className="h-4 w-4" />
            {zh ? "菜单" : "Menu"}
          </button>

          {onCollapse && (
            <button
              type="button"
              className="tactile-button tactile-button-soft hidden h-8 w-8 shrink-0 items-center justify-center p-0 text-[var(--color-text-subtle)] md:flex"
              onClick={onCollapse}
              aria-label={
                isCollapsed
                  ? zh
                    ? "展开侧边栏"
                    : "Expand sidebar"
                  : zh
                    ? "收起侧边栏"
                    : "Collapse sidebar"
              }
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}

          <div className="hidden h-4 w-px bg-[var(--color-surface-border)] sm:block shrink-0" />

          <Breadcrumbs />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 pl-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <BoundaryLink
              href={home}
              className="tactile-button tactile-button-soft inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-subtle)] hover:text-[var(--color-text)] transition-colors sm:px-3 sm:text-caption"
              aria-label={zh ? "返回主页" : "Back to homepage"}
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{zh ? "返回主页" : "Back to homepage"}</span>
            </BoundaryLink>
            <LanguageToggle />
            <span
              className={`rounded-[999px] px-3 py-1.5 text-xs font-semibold ${badgeClasses}`}
            >
              {statusBadge}
            </span>

            <div className="relative" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setMenuOpen((prev) => !prev);
                }}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={zh ? "打开账户菜单" : "Open account menu"}
                className="flex items-center gap-2.5 rounded-[10px] px-1.5 py-1 text-left transition-colors hover:bg-[var(--color-surface-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-gradient-to-br from-[var(--gradient-primary-from)] to-[var(--gradient-primary-to)] text-caption font-semibold text-[var(--color-primary-foreground)] shadow-[var(--shadow-soft)] transition-colors">
                  {isLoading ? (
                    <span className="animate-pulse">…</span>
                  ) : (
                    accountInitial
                  )}
                </div>
                <div className="hidden flex-col text-right text-xs text-[var(--color-text-subtle)] transition-colors md:flex">
                  <span className="text-caption font-semibold text-[var(--color-text)]">
                    {accountLabel}
                  </span>
                  {shouldRenderPublicEmail ? <span>{user?.email}</span> : null}
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-[var(--color-text-subtle)] transition-transform ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  aria-label={zh ? "账户操作" : "Account actions"}
                  className="absolute right-0 mt-2 w-64 rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface-elevated)] p-1.5 text-sm shadow-xl backdrop-blur-xl"
                >
                  <div className="border-b border-[color:var(--color-surface-border)] px-3 py-2.5">
                    <p className="truncate font-semibold text-[var(--color-heading)]">
                      {accountLabel}
                    </p>
                    {shouldRenderPublicEmail && user?.email ? (
                      <p className="truncate text-xs text-[var(--color-text-subtle)]">
                        {user.email}
                      </p>
                    ) : null}
                  </div>

                  <div className="py-1">
                    <BoundaryLink
                      href="/panel/account"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)]"
                    >
                      <ShieldCheck className="h-4 w-4 text-[var(--color-text-subtle)]" aria-hidden="true" />
                      <span>{zh ? "账户与安全" : "Account & security"}</span>
                    </BoundaryLink>

                    <button
                      type="button"
                      role="menuitem"
                      disabled={busyAction !== null}
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
                    >
                      <LogOut className="h-4 w-4 text-[var(--color-text-subtle)]" aria-hidden="true" />
                      <span>
                        {busyAction === "logout"
                          ? zh
                            ? "正在退出..."
                            : "Signing out..."
                          : zh
                            ? "退出登录"
                            : "Sign out"}
                      </span>
                    </button>
                  </div>

                  {canCancelFreeAccount ? (
                    <div className="border-t border-[color:var(--color-surface-border)] pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={busyAction !== null}
                        onClick={() => void handleCancelAccount()}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                      >
                        <UserRoundX className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {busyAction === "cancel"
                            ? zh
                              ? "正在注销..."
                              : "Canceling..."
                            : zh
                              ? "注销 Free 账户"
                              : "Cancel Free account"}
                        </span>
                      </button>
                    </div>
                  ) : null}

                  {actionError ? (
                    <p
                      role="alert"
                      className="mt-1 rounded-lg bg-red-500/10 px-3 py-1.5 text-xs text-red-600"
                    >
                      {actionError}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
