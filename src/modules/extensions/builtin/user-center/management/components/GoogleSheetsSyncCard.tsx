"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitCompareArrows,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  Settings2,
  ShieldCheck,
} from "lucide-react";

import type { ConnectorRuntime } from "../../components/IntegrationsConsole";
import {
  authorizeConnectorWithPopup,
  openOAuthPopupWindow,
} from "../../lib/oauthPopup";
import type { AdminPlanGroupPreview } from "./UserGroupManagement";

const DEFAULT_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1V4u9b6MFIJgVuVAb056jidZLSFMiyhJJj9eDSGud1_I/edit?gid=1136257492#gid=1136257492";

type DiffStatus =
  | "in_sync"
  | "pull_candidate"
  | "push_candidate"
  | "conflict"
  | "unregistered";

type FieldDifference = {
  field: string;
  label: string;
  sheetValue: string;
  systemValue: string;
};

type SubscriptionDiffRow = {
  email: string;
  status: DiffStatus;
  sheetRowNumber?: number;
  differences: FieldDifference[];
};

type DiffResponse = {
  spreadsheetUrl: string;
  spreadsheetId: string;
  gid: string;
  sheetTitle: string;
  authMode: string;
  writable: boolean;
  account?: string;
  diff: {
    totalSheetRows: number;
    totalSystemRecords: number;
    inSyncCount: number;
    pullCandidateCount: number;
    pushCandidateCount: number;
    conflictCount: number;
    unregisteredCount: number;
    rows: SubscriptionDiffRow[];
    pullCsv: string;
  };
};

type PushPreviewState = {
  writable: boolean;
  sheetTitle: string;
  updatedCount: number;
  appendedCount: number;
  preservedUnregisteredCount: number;
  totalOutputRows: number;
};

type Props = {
  onSubscriptionRecordsImport?: (
    csv: string,
    reason: string,
  ) => Promise<AdminPlanGroupPreview>;
  onShowImportPreview?: (preview: AdminPlanGroupPreview, reason: string) => void;
};

const DIFF_LABELS: Record<DiffStatus, string> = {
  in_sync: "已一致",
  pull_candidate: "待拉取 (表→库)",
  push_candidate: "待推送 (库→表)",
  conflict: "字段差异",
  unregistered: "未注册账号",
};

const DIFF_STYLES: Record<DiffStatus, string> = {
  in_sync:
    "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  pull_candidate:
    "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  push_candidate:
    "border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  conflict:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  unregistered:
    "border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-subtle)]",
};

export function GoogleSheetsSyncCard({
  onSubscriptionRecordsImport,
  onShowImportPreview,
}: Props) {
  const [connector, setConnector] = useState<ConnectorRuntime | null>(null);
  const [spreadsheetUrl, setSpreadsheetUrl] = useState(DEFAULT_SHEET_URL);
  const [diffResult, setDiffResult] = useState<DiffResponse | null>(null);
  const [pushPreview, setPushPreview] = useState<PushPreviewState | null>(null);
  const [showOAuthSetup, setShowOAuthSetup] = useState(false);
  const [setupTab, setSetupTab] = useState<"oidc" | "service-account">("oidc");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [serviceAccountJson, setServiceAccountJson] = useState("");
  const [redirectUriHint, setRedirectUriHint] = useState("");
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [busy, setBusy] = useState<
    | "authorize"
    | "diff"
    | "pull"
    | "push-preview"
    | "push-apply"
    | "save-config"
    | null
  >(null);
  const [statusMessage, setStatusMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setRedirectUriHint(
        (prev) =>
          prev || `${window.location.origin}/api/connectors/google-drive/callback`,
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (typeof fetch !== "function") return;
    try {
      const request = fetch("/api/connectors", { cache: "no-store" });
      if (!request || typeof request.then !== "function") return;
      void request
        .then(async (response) => {
          if (!response || !response.ok) return;
          const payload = (await response.json()) as Record<
            string,
            ConnectorRuntime
          >;
          const drive = payload?.["google-drive"];
          if (!cancelled && drive) {
            setConnector(drive);
            if (drive.spreadsheetUrl) {
              setSpreadsheetUrl(drive.spreadsheetUrl);
            }
          }
        })
        .catch(() => undefined);
    } catch {
      // ignore fetch errors in non-browser test environments
    }
    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshDriveRuntime() {
    try {
      const response = await fetch("/api/connectors", { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as Record<
        string,
        ConnectorRuntime
      >;
      const drive = payload?.["google-drive"];
      if (drive) {
        setConnector(drive);
        if (drive.spreadsheetUrl) {
          setSpreadsheetUrl(drive.spreadsheetUrl);
        }
      }
    } catch {
      // ignore refresh errors
    }
  }

  async function handleAuthorize() {
    setBusy("authorize");
    setStatusMessage(null);
    const popup = openOAuthPopupWindow("Google Drive OAuth2 授权");
    try {
      const outcome = await authorizeConnectorWithPopup({
        connectorId: "google-drive",
        popup,
        body: {
          spreadsheetUrl: spreadsheetUrl.trim(),
          returnTo: "/panel/management",
        },
      });
      if (!outcome.ok) {
        const errorText = outcome.error || "Google OAuth2 授权未完成";
        if (
          outcome.code === "oauth_client_not_configured" ||
          errorText.includes("Client ID") ||
          errorText.includes("GOOGLE_CLIENT_ID")
        ) {
          setShowOAuthSetup(true);
          setSetupTab("oidc");
          if (outcome.redirectUri) {
            setRedirectUriHint(outcome.redirectUri);
          } else if (typeof window !== "undefined") {
            setRedirectUriHint(
              `${window.location.origin}/api/connectors/google-drive/callback`,
            );
          }
        }
        throw new Error(errorText);
      }
      if (outcome.redirected) {
        return;
      }
      setShowOAuthSetup(false);
      await refreshDriveRuntime();
      setBusy(null);
      setStatusMessage({
        kind: "success",
        text: outcome.account
          ? `Google OAuth2 授权成功（${outcome.account}），正在自动比对表格…`
          : "Google OAuth2 授权成功，正在自动比对表格…",
      });
      await runDiff();
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "OAuth2 授权失败",
      });
      setBusy(null);
    }
  }

  async function handleSaveAndAuthorize() {
    const trimmedClientId = clientId.trim();
    const trimmedClientSecret = clientSecret.trim();
    if (!trimmedClientId || !trimmedClientSecret) {
      setStatusMessage({
        kind: "error",
        text: "请先填写 Google OAuth2 Client ID 与 Client Secret。",
      });
      return;
    }

    setBusy("save-config");
    setStatusMessage(null);
    try {
      const response = await fetch("/api/connectors/google-drive/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: trimmedClientId,
          clientSecret: trimmedClientSecret,
          ...(spreadsheetUrl.trim()
            ? { spreadsheetUrl: spreadsheetUrl.trim() }
            : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message || "保存 OAuth2 凭据失败");
      }
      await refreshDriveRuntime();
      setBusy(null);
      await handleAuthorize();
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "保存 OAuth2 凭据失败",
      });
      setBusy(null);
    }
  }

  async function handleSaveServiceAccount() {
    const trimmedJson = serviceAccountJson.trim();
    if (!trimmedJson) {
      setStatusMessage({
        kind: "error",
        text: "请粘贴有效的 Google Service Account JSON 凭据。",
      });
      return;
    }

    setBusy("save-config");
    setStatusMessage(null);
    try {
      const response = await fetch("/api/connectors/google-drive/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceAccountJson: trimmedJson,
          ...(spreadsheetUrl.trim()
            ? { spreadsheetUrl: spreadsheetUrl.trim() }
            : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message || "保存 Service Account 凭据失败");
      }
      await refreshDriveRuntime();
      setShowOAuthSetup(false);
      setServiceAccountJson("");
      setStatusMessage({
        kind: "success",
        text: "已保存 Google Service Account 凭据，支持 Google Sheets 双向读写同步。",
      });
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "保存 Service Account 凭据失败",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleCopyRedirectUri() {
    if (!redirectUriHint || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(redirectUriHint);
      setCopiedRedirect(true);
      window.setTimeout(() => setCopiedRedirect(false), 1800);
    } catch {
      // ignore clipboard write errors
    }
  }

  async function runDiff(options?: {
    silentStatus?: boolean;
  }): Promise<DiffResponse | null> {
    if (!spreadsheetUrl.trim()) {
      setStatusMessage({
        kind: "error",
        text: "请先填写有效的 Google Sheets 链接。",
      });
      return null;
    }

    setBusy("diff");
    if (!options?.silentStatus) {
      setStatusMessage(null);
    }
    setPushPreview(null);
    try {
      const response = await fetch("/api/connectors/google-drive/sheets/diff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spreadsheetUrl: spreadsheetUrl.trim() }),
      });
      const payload = (await response.json().catch(() => ({}))) as DiffResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message || "双向比对失败");
      }
      setDiffResult(payload);
      if (!options?.silentStatus) {
        setStatusMessage({
          kind: "success",
          text: `已对比「${payload.sheetTitle}」(${payload.authMode === "public-csv" ? "只读链接模式" : "Google OAuth2 读写模式"})：表格 ${payload.diff.totalSheetRows} 行，系统 ${payload.diff.totalSystemRecords} 条。`,
        });
      }
      return payload;
    } catch (error) {
      if (!options?.silentStatus) {
        setStatusMessage({
          kind: "error",
          text: error instanceof Error ? error.message : "双向比对失败",
        });
      }
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function handlePullToSystem() {
    if (!onSubscriptionRecordsImport) return;
    if (!spreadsheetUrl.trim()) {
      setStatusMessage({
        kind: "error",
        text: "请先填写有效的 Google Sheets 链接。",
      });
      return;
    }
    setBusy("pull");
    setStatusMessage(null);
    try {
      const response = await fetch("/api/connectors/google-drive/sheets/diff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spreadsheetUrl: spreadsheetUrl.trim() }),
      });
      const payload = (await response.json().catch(() => ({}))) as DiffResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message || "拉取 Google Sheet 失败");
      }
      const current = payload;
      setDiffResult(payload);

      const reason = `Google Sheets 双向同步拉取 (${current.spreadsheetId} / ${current.sheetTitle})`;
      const preview = await onSubscriptionRecordsImport(
        current.diff.pullCsv,
        reason,
      );
      if (onShowImportPreview) {
        onShowImportPreview(preview, reason);
      }
      if (preview.noChanges || preview.changes.length === 0) {
        const skippedCount =
          (preview.skipped?.length ?? 0) + current.diff.unregisteredCount;
        setStatusMessage({
          kind: "success",
          text:
            skippedCount > 0
              ? `拉取检查完成：系统与可导入记录已一致（跳过未注册 ${skippedCount} 条）。`
              : "拉取检查完成：系统与表格已一致（0 条待更新）。",
        });
      }
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "拉取预览失败",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handlePushPreview() {
    if (!spreadsheetUrl.trim()) {
      setStatusMessage({
        kind: "error",
        text: "请先填写有效的 Google Sheets 链接。",
      });
      return;
    }
    setBusy("push-preview");
    setStatusMessage(null);
    try {
      const response = await fetch("/api/connectors/google-drive/sheets/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "preview",
          spreadsheetUrl: spreadsheetUrl.trim(),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as PushPreviewState & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message || "生成回写预览失败");
      }
      setPushPreview(payload);
      if (!payload.writable) {
        setStatusMessage({
          kind: "error",
          text: "当前为只读模式，无法写回 Google Sheet。请先点击「Google OAuth2 授权」。",
        });
      }
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "生成回写预览失败",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handlePushApply() {
    if (!spreadsheetUrl.trim()) {
      setStatusMessage({
        kind: "error",
        text: "请先填写有效的 Google Sheets 链接。",
      });
      return;
    }
    setBusy("push-apply");
    setStatusMessage(null);
    try {
      const response = await fetch("/api/connectors/google-drive/sheets/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "apply",
          spreadsheetUrl: spreadsheetUrl.trim(),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        updatedCount?: number;
        appendedCount?: number;
        preservedUnregisteredCount?: number;
        sheetTitle?: string;
        lastSyncedAt?: string;
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message || "写回 Google Sheet 失败");
      }
      setPushPreview(null);
      setStatusMessage({
        kind: "success",
        text: `已写回「${payload.sheetTitle ?? "Google Sheet"}」：更新 ${payload.updatedCount ?? 0} 行，新增 ${payload.appendedCount ?? 0} 行（保留 ${payload.preservedUnregisteredCount ?? 0} 行未注册记录）。`,
      });
      await runDiff({ silentStatus: true });
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "写回 Google Sheet 失败",
      });
    } finally {
      setBusy(null);
    }
  }

  const isOAuthWritable = Boolean(connector?.writable || diffResult?.writable);

  return (
    <section
      aria-label="Google Sheets 双向同步"
      className="rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface-subtle)] p-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-[var(--color-primary)]" />
            <h3 className="text-sm font-semibold text-[var(--color-heading)]">
              Google Sheets 双向同步
            </h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                isOAuthWritable
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              {isOAuthWritable ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  Google OAuth2 可读写
                  {connector?.account ? ` · ${connector.account}` : ""}
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3 w-3" />
                  仅只读链接（写回需 OAuth2）
                </>
              )}
            </span>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            直接对比 Google Sheet 与 Accounts 数据库的订阅套餐、配额、有效期与费用，支持事务性拉取（Pull）与无损回写（Push）。
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleAuthorize()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
          >
            {busy === "authorize" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-primary)]" />
            )}
            Google OAuth2 授权
          </button>
          <button
            type="button"
            onClick={() => setShowOAuthSetup((prev) => !prev)}
            aria-expanded={showOAuthSetup}
            className="inline-flex items-center gap-1 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"
          >
            <Settings2 className="h-3.5 w-3.5" />
            OAuth2 配置
          </button>
          <Link
            href="/panel/connector"
            className="inline-flex items-center gap-1 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"
          >
            连接器中心
          </Link>
        </div>
      </div>

      {showOAuthSetup ? (
        <div
          aria-label="Google OAuth2 / OIDC 凭据配置"
          className="mt-3 space-y-3 rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] p-3.5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--color-primary)]" />
              <span className="text-xs font-semibold text-[var(--color-heading)]">
                Google OAuth2 / OIDC 凭据配置
              </span>
              <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)]">
                {connector?.oauthConfigured
                  ? "已配置 Client 凭据"
                  : "未检测到服务端环境变量"}
              </span>
            </div>
            <div className="inline-flex rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-subtle)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSetupTab("oidc")}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  setupTab === "oidc"
                    ? "bg-[var(--color-surface)] text-[var(--color-heading)] shadow-xs"
                    : "text-[var(--color-text-muted)]"
                }`}
              >
                Google OAuth2 / OIDC
              </button>
              <button
                type="button"
                onClick={() => setSetupTab("service-account")}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  setupTab === "service-account"
                    ? "bg-[var(--color-surface)] text-[var(--color-heading)] shadow-xs"
                    : "text-[var(--color-text-muted)]"
                }`}
              >
                Service Account JSON
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs">
            <div className="min-w-0 flex-1">
              <span className="text-[var(--color-text-muted)]">
                授权回调地址（Redirect URI）：
              </span>
              <code className="break-all font-mono text-[11px] text-[var(--color-heading)]">
                {redirectUriHint || "/api/connectors/google-drive/callback"}
              </code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyRedirectUri()}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px] font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]"
            >
              {copiedRedirect ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  已复制
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  复制回调地址
                </>
              )}
            </button>
          </div>

          {setupTab === "oidc" ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="block font-medium text-[var(--color-text-muted)]">
                  Google OAuth2 Client ID
                </span>
                <input
                  type="text"
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                  placeholder="xxx.apps.googleusercontent.com"
                  className="h-9 w-full rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-subtle)] px-3 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="block font-medium text-[var(--color-text-muted)]">
                  Google OAuth2 Client Secret
                </span>
                <input
                  type="password"
                  value={clientSecret}
                  onChange={(event) => setClientSecret(event.target.value)}
                  placeholder="GOCSPX-..."
                  className="h-9 w-full rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-subtle)] px-3 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
              </label>
              <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowOAuthSetup(false)}
                  className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-1.5 text-xs text-[var(--color-text-muted)]"
                >
                  收起
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleSaveAndAuthorize()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
                >
                  {busy === "save-config" ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  保存并授权
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <label className="block space-y-1 text-xs">
                <span className="block font-medium text-[var(--color-text-muted)]">
                  Google Service Account JSON（需将目标表格共享给 client_email 编辑权限）
                </span>
                <textarea
                  rows={4}
                  value={serviceAccountJson}
                  onChange={(event) => setServiceAccountJson(event.target.value)}
                  placeholder='{"type":"service_account","client_email":"...","private_key":"-----BEGIN PRIVATE KEY-----..."}'
                  className="w-full rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-subtle)] p-2.5 font-mono text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
              </label>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowOAuthSetup(false)}
                  className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-1.5 text-xs text-[var(--color-text-muted)]"
                >
                  收起
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleSaveServiceAccount()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
                >
                  {busy === "save-config" ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  保存 Service Account
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="flex flex-1 items-center gap-2">
          <input
            aria-label="同步目标 Google Sheet URL"
            type="url"
            value={spreadsheetUrl}
            onChange={(event) => setSpreadsheetUrl(event.target.value)}
            placeholder={DEFAULT_SHEET_URL}
            className="h-9 flex-1 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
          <a
            href={spreadsheetUrl || DEFAULT_SHEET_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-2.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"
          >
            打开原表 <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void runDiff()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
          >
            {busy === "diff" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            双向比对
          </button>

          <button
            type="button"
            disabled={busy !== null || !onSubscriptionRecordsImport}
            onClick={() => void handlePullToSystem()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[var(--color-primary)] px-3 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50 dark:bg-[var(--color-action)]"
          >
            {busy === "pull" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowDownToLine className="h-3.5 w-3.5" />
            )}
            从表格拉取 (Pull)
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handlePushPreview()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
          >
            {busy === "push-preview" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowUpFromLine className="h-3.5 w-3.5" />
            )}
            回写到表格 (Push)
          </button>
        </div>
      </div>

      {statusMessage ? (
        <p
          role="status"
          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
            statusMessage.kind === "success"
              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-[color:var(--color-danger-border)] bg-[var(--color-danger-muted)]/40 text-[var(--color-danger-foreground)]"
          }`}
        >
          {statusMessage.text}
        </p>
      ) : null}

      {pushPreview ? (
        <div className="mt-3 flex flex-col gap-2 rounded-lg border border-[color:var(--color-primary)]/30 bg-[var(--color-surface)] p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[var(--color-text)]">
            <span className="font-semibold">回写预览（{pushPreview.sheetTitle}）：</span>
            更新 {pushPreview.updatedCount} 行，新增 {pushPreview.appendedCount} 行，保留未注册 {pushPreview.preservedUnregisteredCount} 行。
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPushPreview(null)}
              className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-1.5 text-xs text-[var(--color-text-muted)]"
            >
              取消
            </button>
            {!pushPreview.writable ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleAuthorize()}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                去授权 Google OAuth2
              </button>
            ) : null}
            <button
              type="button"
              disabled={!pushPreview.writable || busy !== null}
              onClick={() => void handlePushApply()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {busy === "push-apply" ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              确认写回表格
            </button>
          </div>
        </div>
      ) : null}

      {diffResult ? (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-[var(--color-text-muted)]">
              已一致 {diffResult.diff.inSyncCount}
            </span>
            <span className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-sky-700 dark:text-sky-300">
              待拉取 {diffResult.diff.pullCandidateCount}
            </span>
            <span className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-indigo-700 dark:text-indigo-300">
              待推送 {diffResult.diff.pushCandidateCount}
            </span>
            <span className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-amber-700 dark:text-amber-300">
              字段差异 {diffResult.diff.conflictCount}
            </span>
            <span className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-[var(--color-text-subtle)]">
              表格未注册 {diffResult.diff.unregisteredCount}
            </span>
          </div>

          {diffResult.diff.rows.length > 0 ? (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">邮箱</th>
                    <th className="px-3 py-2 font-medium">同步状态</th>
                    <th className="px-3 py-2 font-medium">差异明细</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--color-surface-border)]">
                  {diffResult.diff.rows.map((row) => (
                    <tr key={`${row.email}-${row.status}`}>
                      <td className="px-3 py-2 font-mono text-xs text-[var(--color-heading)]">
                        {row.email}
                        {row.sheetRowNumber ? (
                          <span className="ml-1.5 text-[var(--color-text-subtle)]">
                            #{row.sheetRowNumber}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${DIFF_STYLES[row.status]}`}
                        >
                          {DIFF_LABELS[row.status]}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[var(--color-text-muted)]">
                        {row.differences.length > 0
                          ? row.differences
                              .map(
                                (d) =>
                                  `${d.label}: 表(${d.sheetValue || "空"}) vs 库(${d.systemValue || "空"})`,
                              )
                              .join("；")
                          : row.status === "unregistered"
                            ? "系统暂无此邮箱，Pull 跳过、Push 保留"
                            : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
