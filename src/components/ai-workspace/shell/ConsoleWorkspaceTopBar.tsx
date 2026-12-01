"use client";

import BoundaryLink from "@/components/common/BoundaryLink";

import { hasPublicUserEmail } from "@lib/publicUserIdentity";
import { useUserStore } from "@/lib/userStore";
import { cn } from "@/lib/utils";

/**
 * The signed-in console chrome kept above /ai-workspace. This is the
 * console.svc.plus top bar, not a DeepSeek login chip.
 */
export function ConsoleWorkspaceTopBar() {
  const user = useUserStore((state) => state.user);
  const isLoading = useUserStore((state) => state.isLoading);
  const shouldRenderPublicEmail = hasPublicUserEmail({
    email: user?.email,
    role: user?.role,
  });
  const accountLabel =
    user?.name ??
    user?.username ??
    (shouldRenderPublicEmail ? user?.email : undefined) ??
    (isLoading ? "同步中" : "账户");
  const initial = accountLabel.trim().charAt(0).toUpperCase() || "A";

  return (
    <header
      data-testid="console-topbar"
      className="flex h-12 shrink-0 items-center gap-3 border-b border-[#e4e8ef] bg-white/90 px-4 backdrop-blur-md dark:border-surface-border dark:bg-surface/90"
    >
      <BoundaryLink
        href="/"
        className="text-sm font-semibold tracking-tight text-[#17181c] dark:text-text"
      >
        XWork Technologies
      </BoundaryLink>
      <span className="text-[#c5ccd6]" aria-hidden="true">
        /
      </span>
      <BoundaryLink
        href="/panel"
        className="text-sm text-[#566174] transition hover:text-[#17181c] dark:text-text-muted dark:hover:text-text"
      >
        控制台
      </BoundaryLink>
      <BoundaryLink
        href="/ai-workspace"
        className="text-sm font-medium text-[#075ecc] dark:text-primary"
        aria-current="page"
      >
        AI Workspace
      </BoundaryLink>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <BoundaryLink
          href="/panel/account"
          className={cn(
            "inline-flex max-w-[240px] items-center gap-2 rounded-full border border-[#e4e8ef] bg-white py-1 pl-1 pr-3 text-xs text-[#3d4553] transition hover:bg-[#f6f8fb] dark:border-surface-border dark:bg-surface dark:text-text",
          )}
          title="门户账号"
        >
          <span className="grid size-6 place-items-center rounded-full bg-[#075ecc] text-[11px] font-semibold text-white">
            {initial}
          </span>
          <span className="truncate">{accountLabel}</span>
        </BoundaryLink>
      </div>
    </header>
  );
}
