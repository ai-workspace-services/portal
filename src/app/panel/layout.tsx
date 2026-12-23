"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";

import { XConnectReturnNoticeModal } from "@components/auth/XConnectReturnNoticeModal";
import { useLanguage } from "@i18n/LanguageProvider";
import { LogOut } from "lucide-react";
import { XCONNECT_ORIGIN } from "@/lib/xconnect-site";
import { useXConnectMobile } from "@/lib/use-xconnect-mobile";
import { hasPublicUserEmail } from "@/lib/publicUserIdentity";
import {
  consumeXConnectReturnNoticePending,
  markXConnectReturnNoticeShown,
} from "@/lib/xconnect-return-notice";

import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import { getExtensionRegistry } from "@extensions/loader";
import { resolveAccess, type AccessRule } from "@lib/accessControl";
import { useUserStore } from "@lib/userStore";

const registry = getExtensionRegistry();

type RouteGuard = {
  path: string;
  match: "exact" | "startsWith";
  redirect?: {
    unauthenticated?: string;
    forbidden?: string;
  };
  rule: AccessRule;
};

export default function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [showXConnectReturnNotice, setShowXConnectReturnNotice] =
    useState(false);
  // Keep the console dense by default. The sidebar expands on hover and can
  // be pinned open through the header control for longer navigation sessions.
  // Keep the primary navigation visible when the panel opens. Users can
  // still collapse it with the existing header control.
  const [isCollapsed, setIsCollapsed] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const mobile =
    useXConnectMobile() && ["/panel", "/panel/subscription"].includes(pathname);
  const user = useUserStore((state) => state.user);
  const logout = useUserStore((state) => state.logout);
  const isLoading = useUserStore((state) => state.isLoading);
  const sessionError = useUserStore((state) => state.sessionError);
  const accountLabel = user?.name ?? user?.username ?? user?.email;
  const showEmail = hasPublicUserEmail({ email: user?.email, role: user?.role });

  const handleLogout = async () => {
    await logout();
    window.location.assign("/login");
  };

  const handleDismissXConnectNotice = useCallback(() => {
    markXConnectReturnNoticeShown();
    setShowXConnectReturnNotice(false);
  }, []);

  useEffect(() => {
    if (isLoading || !user) {
      return;
    }
    if (consumeXConnectReturnNoticePending()) {
      markXConnectReturnNoticeShown();
      setShowXConnectReturnNotice(true);
    }
  }, [isLoading, user]);

  const routeGuards = useMemo<RouteGuard[]>(() => {
    return registry.routes
      .filter((route) => route.guard)
      .map((route) => ({
        path: route.path,
        match: route.match ?? "exact",
        redirect: route.redirect,
        rule: route.guard!,
      }))
      .sort((a, b) => b.path.length - a.path.length);
  }, []);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const guard = routeGuards.find((entry) =>
      entry.match === "startsWith"
        ? pathname.startsWith(entry.path)
        : pathname === entry.path,
    );
    if (!guard) {
      return;
    }

    const decision = resolveAccess(user, guard.rule);
    if (!decision.allowed) {
      const redirect = guard.redirect ?? {};
      const destination =
        decision.reason === "unauthenticated"
          ? (redirect.unauthenticated ?? "/login")
          : (redirect.forbidden ?? redirect.unauthenticated ?? "/login");
      if (destination && destination !== pathname) {
        // Carry the reason when the session resolved to no user for a reason
        // the service gave us -- a blocked account reads as "unauthenticated"
        // here, and sending it to a bare /login asks the user to retry the
        // credentials that just worked.
        const target =
          sessionError && destination.startsWith("/login")
            ? `${destination}${destination.includes("?") ? "&" : "?"}error=${encodeURIComponent(sessionError)}`
            : destination;
        router.replace(target);
      }
    }
  }, [isLoading, pathname, routeGuards, router, sessionError, user]);

  if (mobile) {
    return (
      <main
        className={`min-h-dvh bg-[var(--color-surface)] px-5 pt-4 text-[var(--color-text)] ${pathname === "/panel/subscription" ? "pb-28" : "pb-6"}`}
      >
        <nav className="mb-5 flex min-h-11 items-center justify-between">
          <a
            className="font-bold text-[var(--color-heading)]"
            href={XCONNECT_ORIGIN}
          >
            XConnect
          </a>
          <div className="flex min-w-0 items-center gap-2">
            {pathname === "/panel/subscription" ? (
              <a
                className="flex min-h-11 items-center text-[var(--color-primary)]"
                href={`${XCONNECT_ORIGIN}/panel`}
              >
                {language === "zh" ? "用户中心" : "Account"}
              </a>
            ) : null}
            {accountLabel ? (
              <span
                className="max-w-28 truncate text-sm text-[var(--color-text-subtle)]"
                title={showEmail ? user?.email : accountLabel}
              >
                {accountLabel}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm text-[var(--color-text-subtle)] hover:bg-[var(--color-surface-muted)]"
              aria-label={language === "zh" ? "退出登录" : "Sign out"}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{language === "zh" ? "退出" : "Sign out"}</span>
            </button>
          </div>
        </nav>
        {children}
        <XConnectReturnNoticeModal
          open={showXConnectReturnNotice}
          onDismiss={handleDismissXConnectNotice}
        />
      </main>
    );
  }

  return (
    <div className="relative flex min-h-screen w-full min-w-0 bg-gradient-to-br from-[var(--gradient-app-from)] via-[var(--gradient-app-via)] to-[var(--gradient-app-to)] text-[var(--color-text)]">
      <Sidebar
        className={`fixed inset-y-0 left-0 z-40 transform transition-transform duration-200 ease-in-out shrink-0 md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
        onNavigate={() => setOpen(false)}
        collapsed={isCollapsed}
      />

      {open && (
        <div
          className="fixed inset-0 z-30 bg-[var(--color-overlay)] backdrop-blur-sm md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <Header
          onMenu={() => setOpen((prev) => !prev)}
          onCollapse={() => setIsCollapsed((prev) => !prev)}
          isCollapsed={isCollapsed}
        />
        <main className="flex min-w-0 flex-1 flex-col space-y-3 bg-transparent px-2 py-3 text-[var(--color-text)] transition-colors sm:px-3 md:px-4 lg:px-5">
          <div className="flex w-full min-w-0 flex-1 flex-col gap-3 rounded-[6px] border border-[color:var(--color-surface-border)] bg-[var(--color-surface-elevated)] p-3 text-[var(--color-text)] shadow-[var(--shadow-soft)] backdrop-blur md:gap-4 md:p-4">
            {children}
          </div>
        </main>
      </div>
      <XConnectReturnNoticeModal
        open={showXConnectReturnNotice}
        onDismiss={handleDismissXConnectNotice}
      />
    </div>
  );
}
