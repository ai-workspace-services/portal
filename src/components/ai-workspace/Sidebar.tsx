"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowUpFromLine,
  Bot,
  ChevronDown,
  FolderGit2,
  ListChecks,
  LogIn,
  MessageSquare,
  MoreHorizontal,
  Palette,
  Pin,
  Plus,
  Puzzle,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  SquarePen,
  Store,
  UserRound,
  X,
} from "lucide-react";
import BoundaryLink from "@/components/common/BoundaryLink";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

import { PaneToggleIcon } from "@/components/ai-workspace/shell/PaneToggleIcon";
import {
  useWorkspaceShell,
  type TaskItem,
} from "@/components/ai-workspace/shell/WorkspaceShellContext";
import {
  fetchSharedTaskCatalog,
  formatLocation,
  type TaskCatalog,
} from "@/lib/ai-workspace/catalogApi";
import {
  listTaskNamespaces,
  listTaskSessions,
  type TaskSessionSnapshot,
} from "@/lib/ai-workspace/sessionApi";
import { toConsoleHref } from "@/lib/consoleNavigation";
import { useUserStore } from "@/lib/userStore";
import { cn } from "@/lib/utils";

export const WORKBENCH_HREF = "/ai-workspace/tasks";
export const BOT_TEAM_HREF = "/ai-workspace/bot-team";

interface SidebarProps {
  onHide?: () => void;
  mobile?: boolean;
}

function updatedAt(session: TaskSessionSnapshot): number {
  const value = Date.parse(session.updatedAt ?? session.createdAt ?? "");
  return Number.isFinite(value) ? value : 0;
}

export function sessionStatusLabel(session: TaskSessionSnapshot): string {
  const state = String(
    session.taskRun?.state ?? session.lifecycleState ?? "",
  ).toLowerCase();
  if (["queued", "running", "active", "processing"].includes(state))
    return "运行中";
  if (["completed", "succeeded", "done"].includes(state)) return "已完成";
  if (["failed", "cancelled", "canceled"].includes(state)) return "失败";
  return "等待中";
}

export function formatRelativeTime(value: number): string {
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - value) / 60000));
  if (elapsedMinutes < 1) return "刚刚";
  if (elapsedMinutes < 60) return `${elapsedMinutes} 分钟前`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours} 小时前`;
  return `${Math.floor(elapsedHours / 24)} 天前`;
}

function matches(query: string, ...values: (string | undefined)[]): boolean {
  return !query || values.some((value) => value?.toLowerCase().includes(query));
}

/**
 * The one sidebar of the AI Workspace, fused with the official DSH home
 * layout: product brand, a primary new-session action, plugin/automation
 * navigation, a session list, and the Accounts identity in the footer.
 */
export default function Sidebar({ onHide, mobile = false }: SidebarProps) {
  const shell = useWorkspaceShell();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [sessions, setSessions] = useState<TaskSessionSnapshot[]>([]);
  const [catalog, setCatalog] = useState<TaskCatalog | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [cloudError, setCloudError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [catalogResult, sessionsResult] = await Promise.allSettled([
      fetchSharedTaskCatalog(),
      (async () => {
        const namespaces = await listTaskNamespaces();
        const lists = await Promise.all(
          namespaces.map(({ namespaceId }) => listTaskSessions(namespaceId)),
        );
        return lists
          .flat()
          .sort((left, right) => updatedAt(right) - updatedAt(left));
      })(),
    ]);
    if (catalogResult.status === "fulfilled") setCatalog(catalogResult.value);
    if (sessionsResult.status === "fulfilled") setSessions(sessionsResult.value);
    setCloudError(
      catalogResult.status !== "fulfilled" &&
        sessionsResult.status !== "fulfilled",
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, pathname]);

  const query = searchQuery.trim().toLowerCase();
  const localTasks = useMemo(
    () => shell.tasks.filter((task) => matches(query, task.title, task.preview)),
    [query, shell.tasks],
  );
  const cloudSessions = useMemo(
    () =>
      sessions.filter((session) =>
        matches(query, session.title, session.sessionId),
      ),
    [query, sessions],
  );
  const pinnedTasks = useMemo(
    () =>
      (catalog?.pinnedTasks ?? []).filter((task) =>
        matches(
          query,
          task.title,
          task.projectName,
          formatLocation(task.scope, task.location),
        ),
      ),
    [catalog, query],
  );
  const sharedProjects = useMemo(
    () =>
      (catalog?.sharedProjects ?? []).filter((project) =>
        matches(query, project.name, formatLocation(project.scope, project.location)),
      ),
    [catalog, query],
  );

  const closeOnMobile = mobile ? onHide : undefined;
  const onHome = pathname === shell.homeHref;

  const startNewTask = () => {
    shell.createTask();
    if (!onHome) router.push(shell.homeHref);
    closeOnMobile?.();
  };

  const openLocalTask = (task: TaskItem) => {
    shell.selectTask(task.id);
    if (!onHome) router.push(shell.homeHref);
    closeOnMobile?.();
  };

  const hasSessions = localTasks.length + cloudSessions.length > 0;

  return (
    <aside
      aria-label="任务导航"
      className={cn(
        "flex h-full w-[284px] shrink-0 flex-col bg-[#f3f4f6] dark:border-surface-border dark:bg-surface",
        mobile && "w-[min(88vw,320px)] shadow-2xl",
      )}
    >
      <div className="flex items-center gap-2 px-3 pt-3">
        <span className="grid size-8 place-items-center rounded-lg bg-[#17181c] text-[11px] font-semibold text-white">
          X
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold leading-4 text-[#17181c] dark:text-text">
            XWorkmate
          </div>
          <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8a93a2] dark:text-text-subtle">
            AI Workspace
          </div>
        </div>
        <button
          type="button"
          onClick={onHide}
          data-testid="sidebar-collapse"
          className="grid size-8 place-items-center rounded-lg text-[#697386] transition hover:bg-[#e8eaee] hover:text-[#17181c] dark:text-text-muted dark:hover:bg-surface-muted dark:hover:text-text"
          aria-label={mobile ? "关闭任务导航" : "收起边栏"}
        >
          {mobile ? <X className="size-4" /> : <PaneToggleIcon side="left" />}
        </button>
      </div>

      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={startNewTask}
          data-testid="sidebar-new-task"
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#17181c] text-sm font-medium text-white transition hover:bg-black dark:bg-white dark:text-[#17181c]"
        >
          <SquarePen className="size-4" />
          新会话
        </button>
      </div>

      <nav aria-label="工作区" className="mt-3 space-y-0.5 px-2">
        <NavRow
          icon={Puzzle}
          label="插件"
          href={`${shell.homeHref}?view=plugins`}
          selected={searchParams.get("view") === "plugins"}
          onClick={closeOnMobile}
        />
        <NavRow
          icon={Store}
          label="插件市场"
          href={`${shell.homeHref}?view=marketplace`}
          selected={searchParams.get("view") === "marketplace"}
          onClick={closeOnMobile}
        />
        <NavRow
          href={WORKBENCH_HREF}
          icon={Sparkles}
          label="自动化任务"
          selected={pathname.startsWith(WORKBENCH_HREF) && searchParams.get("view") !== "marketplace"}
          onClick={closeOnMobile}
        />
        <NavRow
          href={BOT_TEAM_HREF}
          icon={Bot}
          label="Bot 团队"
          selected={pathname.startsWith(BOT_TEAM_HREF)}
          onClick={closeOnMobile}
        />
        <NavRow icon={MoreHorizontal} label="更多" href="/panel" onClick={closeOnMobile} />
      </nav>

      <div className="mt-4 flex items-center gap-1 px-4 pb-1">
        <span className="text-eyebrow font-semibold uppercase tracking-wider text-[#8a93a2] dark:text-text-subtle">
          会话
        </span>
        <button
          type="button"
          onClick={() => void load()}
          className="ml-auto grid size-6 place-items-center rounded-md text-[#8a93a2] transition hover:bg-[#e8eaee] hover:text-[#17181c] dark:text-text-subtle dark:hover:bg-surface-muted dark:hover:text-text"
          aria-label="刷新任务与会话"
        >
          <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
        </button>
        <button
          type="button"
          className="grid size-6 place-items-center rounded-md text-[#8a93a2] transition hover:bg-[#e8eaee] hover:text-[#17181c] dark:text-text-subtle dark:hover:bg-surface-muted dark:hover:text-text"
          aria-label="排序会话"
        >
          <ChevronDown className="size-3.5" />
        </button>
      </div>

      <div className="px-3 pb-2">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#8a93a2] dark:text-text-subtle" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="搜索会话"
            className="h-8 w-full rounded-lg border border-transparent bg-white/80 pl-8 pr-2 text-xs text-[#17181c] outline-none transition placeholder:text-[#8a93a2] focus:border-[#1260cc] focus:ring-2 focus:ring-blue-100 dark:border-surface-border dark:bg-surface-muted dark:text-text dark:placeholder:text-text-subtle"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {!hasSessions && !loading && !cloudError ? (
          <div className="px-3 py-10 text-center text-sm text-[#8a93a2] dark:text-text-subtle">
            暂无会话
          </div>
        ) : null}

        {localTasks.length ? (
          <TaskGroup icon={ListChecks} label="当前会话" count={localTasks.length}>
            {localTasks.map((task) => (
              <TaskRow
                key={task.id}
                icon={ListChecks}
                title={task.title}
                subtitle={task.preview}
                meta={formatRelativeTime(task.updatedAt)}
                selected={onHome && shell.activeTaskId === task.id}
                running={task.state === "running"}
                onClick={() => openLocalTask(task)}
              />
            ))}
          </TaskGroup>
        ) : null}

        {cloudSessions.length ? (
          <TaskGroup icon={MessageSquare} label="云端会话" count={cloudSessions.length}>
            {cloudSessions.map((session) => {
              const href = `/ai-workspace/conversation/${encodeURIComponent(session.sessionId)}`;
              return (
                <TaskRow
                  key={`${session.namespaceId}-${session.sessionId}`}
                  href={href}
                  icon={MessageSquare}
                  title={session.title?.trim() || "未命名会话"}
                  subtitle={sessionStatusLabel(session)}
                  meta={updatedAt(session) ? formatRelativeTime(updatedAt(session)) : ""}
                  selected={pathname === href}
                  onClick={closeOnMobile}
                />
              );
            })}
          </TaskGroup>
        ) : null}

        {pinnedTasks.length ? (
          <TaskGroup icon={Pin} label="置顶任务" count={pinnedTasks.length}>
            {pinnedTasks.map((task) => (
              <TaskRow
                key={task.id}
                href={`${WORKBENCH_HREF}?task=${encodeURIComponent(task.id)}`}
                icon={Pin}
                title={task.title}
                subtitle={task.projectName || "会话任务"}
                selected={
                  pathname === WORKBENCH_HREF && searchParams.get("task") === task.id
                }
                onClick={closeOnMobile}
              />
            ))}
          </TaskGroup>
        ) : null}

        {sharedProjects.length ? (
          <TaskGroup icon={FolderGit2} label="共享工程" count={sharedProjects.length}>
            {sharedProjects.map((project) => (
              <TaskRow
                key={project.key}
                href={`${WORKBENCH_HREF}?project=${encodeURIComponent(project.name)}`}
                icon={FolderGit2}
                title={project.name}
                subtitle={project.sources.join(" · ")}
                selected={
                  pathname === WORKBENCH_HREF &&
                  searchParams.get("project") === project.name
                }
                onClick={closeOnMobile}
              />
            ))}
          </TaskGroup>
        ) : null}

        {cloudError ? (
          <button
            type="button"
            onClick={() => void load()}
            className="w-full px-3 py-3 text-left text-xs leading-5 text-[#8a93a2] hover:text-[#566174] dark:text-text-subtle dark:hover:text-text-muted"
          >
            云端会话暂时不可用，点击重试
          </button>
        ) : null}
      </div>

      <SidebarFooter />
    </aside>
  );
}

function NavRow({
  href,
  icon: Icon,
  label,
  selected = false,
  onClick,
  testId,
}: {
  href?: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  selected?: boolean;
  onClick?: () => void;
  testId?: string;
}) {
  const className = cn(
    "flex h-[34px] w-full items-center gap-2.5 rounded-lg px-2.5 text-sm transition",
    selected
      ? "bg-[#eaf2fd] font-medium text-[#075ecc] dark:bg-primary-muted dark:text-primary"
      : "text-[#3d4553] hover:bg-[#f0f3f7] dark:text-text dark:hover:bg-surface-muted",
  );
  const content = (
    <>
      <Icon className="size-4 shrink-0" />
      <span>{label}</span>
    </>
  );
  return href ? (
    <BoundaryLink
      href={href}
      onClick={onClick}
      className={className}
      aria-current={selected ? "page" : undefined}
      data-testid={testId}
    >
      {content}
    </BoundaryLink>
  ) : (
    <button type="button" onClick={onClick} className={className} data-testid={testId}>
      {content}
    </button>
  );
}

function TaskGroup({
  icon: Icon,
  label,
  count,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  count: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex h-7 w-full items-center gap-1.5 rounded-md px-2 text-xs text-[#697386] transition hover:bg-[#f0f3f7] dark:text-text-muted dark:hover:bg-surface-muted"
      >
        <ChevronDown
          className={cn("size-3.5 transition-transform", !open && "-rotate-90")}
        />
        <Icon className="size-3.5" />
        <span className="font-medium">{label}</span>
        <span className="ml-auto tabular-nums text-[#8a93a2] dark:text-text-subtle">{count}</span>
      </button>
      {open ? <div className="mt-0.5 space-y-0.5">{children}</div> : null}
    </section>
  );
}

function TaskRow({
  href,
  icon: Icon,
  title,
  subtitle,
  meta,
  selected,
  running = false,
  onClick,
}: {
  href?: string;
  icon: ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  meta?: string;
  selected: boolean;
  running?: boolean;
  onClick?: () => void;
}) {
  const className = cn(
    "flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition",
    selected ? "bg-[#edf1f6] dark:bg-surface-muted" : "hover:bg-[#f3f5f8] dark:hover:bg-surface-muted",
  );
  const content = (
    <>
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-white text-[#697386] shadow-[0_0_0_1px_#e4e8ef] dark:text-text-muted">
        {running ? (
          <RefreshCw className="size-3 animate-spin text-[#075ecc] dark:text-primary" />
        ) : (
          <Icon className="size-3" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-sm text-[#17181c] dark:text-text">
            {title}
          </span>
          {meta ? (
            <span className="shrink-0 text-eyebrow text-[#8a93a2] dark:text-text-subtle">{meta}</span>
          ) : null}
        </span>
        {subtitle ? (
          <span className="block truncate text-xs text-[#8a93a2] dark:text-text-subtle">{subtitle}</span>
        ) : null}
      </span>
    </>
  );
  return href ? (
    <BoundaryLink
      href={href}
      onClick={onClick}
      className={className}
      aria-current={selected ? "page" : undefined}
      title={title}
    >
      {content}
    </BoundaryLink>
  ) : (
    <button
      type="button"
      onClick={onClick}
      className={className}
      aria-current={selected ? "page" : undefined}
      title={title}
    >
      {content}
    </button>
  );
}

/**
 * Settings, appearance and sign-in live in the console and auth boundaries,
 * outside the workspace build, so they are full-page navigations.
 */
function openPage(href: string) {
  window.location.assign(toConsoleHref(href));
}

function SidebarFooter() {
  const user = useUserStore((state) => state.user);
  const isLoading = useUserStore((state) => state.isLoading);
  const accountName = user?.name || user?.username || user?.email || "账户";
  const itemClass =
    "flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm text-[#3d4553] outline-none data-[highlighted]:bg-[#f0f3f7] dark:text-text dark:data-[highlighted]:bg-surface-muted";
  return (
    <div className="border-t border-[#e4e8ef] px-3 py-2 dark:border-surface-border">
      <div className="mb-2 flex items-center gap-2">
        <span className="inline-flex items-center rounded-md bg-[#e8f1ff] px-2 py-0.5 text-[11px] font-medium text-[#3b6cb5] dark:bg-primary-muted dark:text-primary">
          工作区
        </span>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-[#566174] transition hover:bg-[#e8eaee] dark:text-text-muted"
          title="导入会话即将在后续版本提供"
        >
          <ArrowUpFromLine className="size-3" />
          导入会话
        </button>
      </div>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            data-testid="sidebar-footer-menu"
            className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-[#3d4553] transition hover:bg-[#f0f3f7] dark:text-text dark:hover:bg-surface-muted"
            aria-label="设置与账户"
          >
            <Settings className="size-4 shrink-0 text-[#697386] dark:text-text-muted" />
            <span className="min-w-0 flex-1 truncate text-left">
              {user ? `已登录 · ${accountName}` : isLoading ? "同步中" : "未登录"}
            </span>
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="top"
            align="start"
            sideOffset={6}
            className="z-50 w-[240px] rounded-xl border border-[#e4e8ef] bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.12)] dark:border-surface-border"
          >
            <DropdownMenu.Item className={itemClass} onSelect={() => openPage("/panel/account")}>
              <Settings className="size-4 text-[#697386] dark:text-text-muted" />
              设置
            </DropdownMenu.Item>
            <DropdownMenu.Item className={itemClass} onSelect={() => openPage("/panel/appearance")}>
              <Palette className="size-4 text-[#697386] dark:text-text-muted" />
              外观
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-[#eef1f5] dark:bg-surface-muted" />
            {user ? (
              <DropdownMenu.Item className={itemClass} onSelect={() => openPage("/panel/account")}>
                <UserRound className="size-4 text-[#697386] dark:text-text-muted" />
                <span className="truncate">{accountName}</span>
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Item
                className={itemClass}
                onSelect={() => openPage("/login?redirect=%2Fai-workspace")}
              >
                <LogIn className="size-4 text-[#697386] dark:text-text-muted" />
                登录 / 注册
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
