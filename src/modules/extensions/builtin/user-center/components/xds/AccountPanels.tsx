"use client";

/**
 * 用户中心 —— Micro SaaS 模版第 2 页的组成面板
 *
 * 设计稿：shipyard-kit/.github → design-system/micro-saas-模版/02-user-center.html
 *
 * 数据纪律（沿用 design-qa.md 里已经写死的约束）：
 * 节点卡只渲染 API 实际返回的 name / address / server_name / port / protocols。
 * 不推断也不伪造在线、延迟、负载、流量。API 没给的字段一律显示 `—`，
 * 让「没有数据」和「数据是 0」在界面上可区分。
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { accountSecurityCopy } from "@/lib/account-security";
import Image from "next/image";
import BoundaryLink from "@/components/common/BoundaryLink";
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Copy,
  Download,
  MapPin,
  RefreshCw,
  Server,
  ShieldCheck,
} from "lucide-react";
import { toDataURL } from "qrcode";

import { XCONNECT_DOWNLOAD } from "@/lib/xconnect-site";
import { formatBytes } from "@lib/format";
import {
  XdsBadge,
  XdsButton,
  XdsCard,
  XdsCardBody,
  XdsCardFoot,
  XdsCardHead,
  XdsEmpty,
  XdsMeter,
} from "@/components/ui/xds";
import { buildVlessUri, standardXhttpNode, type VlessNode } from "../../lib/vless";
import {
  groupRegionalPools,
  regionalClosureReasonLabel,
  regionalNodeOptions,
  type RegionalPool,
  type RegionalPoolResourceGroup,
} from "../../lib/regionalPools";
import type {
  AccountPolicy,
  AccountUsageSummary,
} from "../../lib/fetchAccountUsage";

import { VlessProfileOptions, useVlessProfile } from "../VlessProfileOptions";
import { accountSyncPresentation } from "../../lib/accountSyncPresentation";

const DASH = "—";
// Region pills stay on one row up to this many; beyond it the panel uses a select.
const REGION_PILL_LIMIT = 3;

function regionalResourceGroupLabel(group: RegionalPoolResourceGroup): string {
  const labels: Record<RegionalPoolResourceGroup, string> = {
    shared: "shared · Free + Plus + Pro",
    free: "free · Free + Plus + Pro",
    plus: "plus · Plus + Pro",
    pro: "pro · Pro",
    custom: "custom · Private",
    team: "team · Team",
    unknown: DASH,
  };
  return labels[group];
}

function pct(value?: number | null): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${Math.min(100, Math.max(0, value)).toFixed(1)}`
    : DASH;
}

function bytesOrDash(value?: number | null): string {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? formatBytes(value)
    : DASH;
}

function currentPlanMaxQuota(usage?: AccountUsageSummary): number | undefined {
  if (
    usage?.planAssignmentStatus === "assigned" &&
    usage.currentPlan?.assigned
  ) {
    return usage.currentPlan.maxTrafficBytes;
  }
  return usage?.defaultPlan?.maxTrafficBytes;
}

function dateOrDash(value?: string | null): string {
  if (!value) return DASH;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? DASH : d.toLocaleDateString();
}

/* ═══════════════════════════════════ 账户设置进度 ═══════════════════════════════════ */

export type OnboardingState = {
  emailVerified: boolean;
  mfaEnabled: boolean;
  mfaPending: boolean;
  credentialsReady: boolean;
  connectionVerified: boolean;
};

/**
 * 三步引导。规范要求一个视觉区块内只能有一个 primary 按钮 —— 只有「当前
 * 待办」那一步用 primary，已完成的用 secondary，未开始的用 ghost。
 * 原版三个步骤三个同等权重按钮，用户不知道先点哪个。
 */
export function OnboardingProgress({
  state,
  zh,
  onSetupMfa,
  connectionContent,
  mobile = false,
  onRefresh,
}: {
  state: OnboardingState;
  zh: boolean;
  onSetupMfa: () => void;
  connectionContent?: ReactNode;
  mobile?: boolean;
  onRefresh?: () => void;
}) {
  const step1Done = state.emailVerified;
  const step2Done = state.credentialsReady;
  const step3Done = state.connectionVerified;
  const doneCount = [step1Done, step2Done, step3Done].filter(Boolean).length;
  // 第一个未完成的步骤就是「当前待办」
  const activeIndex = [step1Done, step2Done, step3Done].findIndex((d) => !d);
  const progressTone = doneCount === 3 ? "success" : "primary";

  const steps = [
    {
      done: step1Done,
      title: zh ? "完善账户安全" : "Secure the account",
      desc: accountSecurityCopy(zh ? "zh" : "en").securityStep,
      checks: [
        {
          ok: state.emailVerified,
          label: zh ? "邮箱已验证" : "Email verified",
        },
        {
          ok: state.mfaEnabled && !state.mfaPending,
          label: state.mfaPending
            ? zh
              ? "多因素认证待确认"
              : "MFA pending confirmation"
            : zh
              ? "多因素认证已绑定"
              : "MFA bound",
        },
      ],
    },
    {
      done: step2Done,
      title: zh ? "获取 VLESS 连接" : "Get VLESS credentials",
      desc: zh
        ? "生成二维码或复制订阅链接，导入支持 VLESS 的客户端。"
        : "Generate a QR code or copy the subscription link into a VLESS client.",
      checks: [
        {
          ok: state.credentialsReady,
          label: zh ? "连接凭据已就绪" : "Credentials ready",
        },
      ],
    },
    {
      done: step3Done,
      title: zh ? "验证连接" : "Verify the link",
      desc: zh
        ? "导入客户端后回到这里确认节点与连接配置是否可用。"
        : "Come back after importing to confirm nodes and connection config.",
      checks: [
        {
          ok: state.connectionVerified,
          label: zh ? "节点配置已下发" : "Node config delivered",
        },
      ],
    },
  ];

  if (mobile) {
    return (
      <section className="space-y-3" aria-labelledby="xconnect-getting-started">
        <h2 id="xconnect-getting-started" className="xds-panel-title">
          {zh ? "开始使用" : "Get started"}
        </h2>
        <div className="flex items-center gap-3">
          <span>{doneCount} / 3</span>
          <XdsMeter
            percent={(doneCount / 3) * 100}
            tone={progressTone}
            label={zh ? "账户设置进度" : "Setup progress"}
            className="flex-1"
          />
        </div>
        {steps.map((step, index) => (
          <details
            key={step.title}
            open={index === activeIndex}
            className="rounded-xl border border-[color:var(--color-surface-border)]"
          >
            <summary
              className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-t-xl px-3 font-semibold ${index === activeIndex ? "bg-[var(--color-primary-muted)]" : ""}`}
            >
              {step.done ? (
                <Check size={16} aria-hidden />
              ) : (
                <span aria-hidden>{index + 1}</span>
              )}
              {index === 1 ? (zh ? "获取连接" : "Get connected") : step.title}
              {step.done ? (
                <XdsBadge tone="success">{zh ? "已完成" : "Done"}</XdsBadge>
              ) : null}
              <ChevronRight size={16} className="ml-auto" aria-hidden />
            </summary>
            <div className="space-y-2 px-3 pb-3 pt-2">
              {index === 1 ? (
                connectionContent
              ) : (
                <p className="xds-t-caption">{step.desc}</p>
              )}
              {index === 0 ? (
                <XdsButton className="min-h-11 w-full" onClick={onSetupMfa}>
                  {zh ? "管理 MFA" : "Manage MFA"}
                </XdsButton>
              ) : null}
              {index === 2 ? (
                <>
                  <p className="xds-t-caption">
                    {state.credentialsReady
                      ? zh
                        ? "节点配置已下发"
                        : "Node configuration delivered"
                      : zh
                        ? "等待节点配置"
                        : "Waiting for configuration"}
                  </p>
                  <p className="xds-t-caption">
                    {step3Done
                      ? zh
                        ? "已收到连接用量"
                        : "Connection usage received"
                      : zh
                        ? "等待客户端连接用量"
                        : "Waiting for client usage"}
                  </p>
                  <XdsButton className="min-h-11 w-full" onClick={onRefresh}>
                    {zh ? "刷新状态" : "Refresh"}
                  </XdsButton>
                </>
              ) : null}
            </div>
          </details>
        ))}
        <BoundaryLink className="xds-btn xds-btn-ghost min-h-11 w-full" href="/docs">
          {zh ? "安装与使用帮助" : "Setup help"}
        </BoundaryLink>
      </section>
    );
  }

  return (
    <section className="xds-onboard">
      <div className="xds-onboard-head">
        <div>
          <div className="xds-panel-title">
            {zh ? "账户设置进度" : "Account setup progress"}
          </div>
          <p className="xds-t-caption" style={{ marginTop: 3 }}>
            {accountSecurityCopy(zh ? "zh" : "en").setupProgress}
          </p>
        </div>
        <div className="xds-prog">
          <span
            className="xds-t-mono xds-t-caption"
            style={{ color: "var(--text-primary)" }}
          >
            {doneCount} / 3
          </span>
          <XdsMeter
            percent={(doneCount / 3) * 100}
            tone={progressTone}
            label={zh ? "账户设置进度" : "Setup progress"}
            className="xds-prog-track"
          />
        </div>
      </div>

      <div className="xds-steps3">
        {steps.map((step, i) => (
          <div
            key={step.title}
            className={`xds-s3${i === activeIndex ? " xds-is-active" : ""}`}
          >
            <div className="xds-s3-top">
              <span
                className="xds-step-num"
                style={
                  step.done
                    ? {
                        background: "var(--success-fill, var(--success))",
                        borderColor: "var(--success-fill, var(--success))",
                        color: "#fff",
                      }
                    : i === activeIndex
                      ? {
                          background: "var(--action-bg, var(--blue-500))",
                          borderColor: "var(--action-bg, var(--blue-500))",
                          color: "#fff",
                        }
                      : undefined
                }
              >
                {step.done ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : (
                  i + 1
                )}
              </span>
              <span className="xds-s3-title">{step.title}</span>
              {step.done ? (
                <XdsBadge tone="success">{zh ? "已完成" : "Done"}</XdsBadge>
              ) : i === activeIndex ? (
                <XdsBadge tone="warning">{zh ? "待办" : "To do"}</XdsBadge>
              ) : (
                <XdsBadge>{zh ? "待验证" : "Pending"}</XdsBadge>
              )}
            </div>

            <p className="xds-s3-desc">{step.desc}</p>

            <div className="xds-s3-checks">
              {step.checks.map((c) => (
                <div
                  key={c.label}
                  className={`xds-s3-check ${c.ok ? "xds-ok" : "xds-todo"}`}
                >
                  {c.ok ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5"
                      style={{ color: "var(--success)" }}
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {c.label}
                </div>
              ))}
            </div>

            {i === 1 && connectionContent ? (
              <div className="xds-s3-connection">{connectionContent}</div>
            ) : null}

            <div className="xds-s3-act">
              {i === 0 ? (
                <XdsButton
                  variant={i === activeIndex ? "primary" : "secondary"}
                  size="sm"
                  onClick={onSetupMfa}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {step.done
                    ? zh
                      ? "管理 MFA"
                      : "Manage MFA"
                    : zh
                      ? "去绑定 MFA"
                      : "Bind MFA"}
                </XdsButton>
              ) : null}
              {i === 1 && !connectionContent ? (
                <a
                  href="#xds-vless"
                  className={`xds-btn xds-btn-sm ${i === activeIndex ? "xds-btn-primary" : "xds-btn-secondary"}`}
                >
                  {zh ? "查看连接凭据" : "View credentials"}
                </a>
              ) : null}
              {i === 2 ? (
                <a
                  href="#xds-vless"
                  className={`xds-btn xds-btn-sm ${i === activeIndex ? "xds-btn-primary" : "xds-btn-ghost"}`}
                >
                  {zh ? "查看连接凭据" : "View credentials"}
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════ 账户元信息条 ═══════════════════════════════════ */

export function IdentityStrip({
  items,
}: {
  items: Array<{ k: string; v: ReactNode }>;
}) {
  return (
    <div className="xds-kv-strip">
      {items.map((item) => (
        <div key={item.k} className="xds-kv">
          <div className="xds-kv-k">{item.k}</div>
          <div className="xds-kv-v">{item.v}</div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════ VLESS 连接卡 ═══════════════════════════════════ */

export function VlessConnectionCard({
  accountId,
  proxyUuid,
  nodes,
  zh,
  embedded = false,
  accessPaused = false,
  mobile = false,
  onRefresh,
}: {
  accountId?: string;
  /** 代理 UUID —— VLESS 访问凭据，与账户身份 uuid 是两个字段（见 #220） */
  proxyUuid: string | null;
  nodes: VlessNode[];
  zh: boolean;
  embedded?: boolean;
  accessPaused?: boolean;
  mobile?: boolean;
  onRefresh?: () => void;
}) {
  const [selectedRegionCode, setSelectedRegionCode] = useState<string | null>(
    null,
  );
  const regionOptions = useMemo(() => regionalNodeOptions(nodes), [nodes]);
  // The pill row fits three regions on one line at the panel's width. A fourth
  // wraps onto a line of its own and reads as a stray control rather than part
  // of the group, so hand the choice to the select from four regions up.
  const useCompactRegionSelect =
    regionOptions.length > REGION_PILL_LIMIT ||
    new Set(regionOptions.map(({ pool }) => pool.code)).size <
      regionOptions.length;
  const regionGroups = useMemo(() => {
    const groups = new Map<string, typeof regionOptions>();
    for (const option of regionOptions) {
      const group = groups.get(option.pool.code) ?? [];
      group.push(option);
      groups.set(option.pool.code, group);
    }
    return [...groups.values()];
  }, [regionOptions]);
  const node = useMemo(() => {
    return (
      regionOptions.find(({ pool }) => pool.key === selectedRegionCode)?.node ??
      regionOptions[0]?.node
    );
  }, [regionOptions, selectedRegionCode]);
  useEffect(() => {
    const currentRegion = regionOptions.find(
      ({ node: candidate }) => candidate === node,
    )?.pool.key;
    if (!currentRegion) {
      setSelectedRegionCode(null);
      return;
    }
    if (selectedRegionCode !== currentRegion)
      setSelectedRegionCode(currentRegion);
  }, [node, regionOptions, selectedRegionCode]);
  const profiles = useVlessProfile(node, accountId, proxyUuid, !accessPaused);
  const standardUri = useMemo(
    () =>
      buildVlessUri(proxyUuid, node?.uri_scheme_xhttp ? standardXhttpNode(node) : node),
    [proxyUuid, node],
  );
  const uri = accessPaused ? null : profiles.connectionUri(standardUri);
  const [generatedQr, setQr] = useState<{ uri: string; dataUrl: string } | null>(null);
  const qr = generatedQr?.uri === uri ? generatedQr?.dataUrl : undefined;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!uri) {
      setQr(null);
      return () => {
        cancelled = true;
      };
    }
    toDataURL(uri, { margin: 1, width: 232, errorCorrectionLevel: "M" })
      .then((url) => {
        if (!cancelled) setQr({ uri, dataUrl: url });
      })
      .catch((err) => {
        console.warn("Failed to render VLESS QR", err);
        if (!cancelled) setQr(null);
      });
    return () => {
      cancelled = true;
    };
  }, [uri]);

  const handleCopy = useCallback(async () => {
    if (!uri) return;
    try {
      await navigator.clipboard.writeText(uri);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (err) {
      console.warn("Failed to copy VLESS URI", err);
    }
  }, [uri]);

  const handleDownload = useCallback(() => {
    if (!uri) return;
    const blob = new Blob([uri], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "xconnect-subscription.txt";
    a.click();
    URL.revokeObjectURL(url);
  }, [uri]);

  const qrContent = (
    <figure className="m-0 space-y-2">
      <div className={qr && uri ? "xds-qr xds-qr-ready" : "xds-qr"}>
        {qr && uri ? (
          <Image
            src={qr}
            alt={zh ? "VLESS 订阅二维码" : "VLESS subscription QR code"}
            width={102}
            height={102}
            unoptimized
            style={{ width: "100%", height: "auto" }}
          />
        ) : (
          <div
            style={{
              display: "grid",
              placeItems: "center",
              height: "100%",
              fontSize: "var(--fs-micro)",
              color: "var(--text-tertiary)",
            }}
          >
            {accessPaused
              ? zh
                ? "连接已暂停"
                : "Connection paused"
              : zh
                ? "二维码待生成"
                : "QR code pending"}
          </div>
        )}
      </div>
      {qr && uri && (
        <figcaption className="text-sm font-semibold" aria-live="polite">{profiles.label}</figcaption>
      )}
    </figure>
  );

  const cardBody = (
    <XdsCardBody className="xds-vless-body">
      {regionOptions.length > 1 ? (
        <div
          className="xds-vless-regions"
          aria-label={zh ? "选择节点区域" : "Choose node region"}
        >
          <div className="xds-vless-regions-label">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {zh ? "节点区域" : "Node region"}
          </div>
          {useCompactRegionSelect ? (
            <select
              className="xds-vless-region-select"
              aria-label={zh ? "选择节点区域" : "Choose node region"}
              value={selectedRegionCode ?? ""}
              onChange={(event) => {
                setSelectedRegionCode(event.target.value);
                profiles.select();
              }}
            >
              {regionGroups.map((options) => (
                <optgroup
                  key={options[0].pool.code}
                  label={zh ? options[0].pool.zhName : options[0].pool.enName}
                >
                  {options.map((option) => (
                    <option key={option.pool.key} value={option.pool.key}>
                      {`${option.pool.shortCode} · ${option.pool.entry}${option.pool.private ? (zh ? " · 专属" : " · Private") : ""}`}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          ) : (
            <div className="xds-vless-region-list" role="list">
              {regionOptions.map((option) => {
                const active = selectedRegionCode === option.pool.key;
                return (
                  <button
                    key={option.pool.key}
                    type="button"
                    aria-pressed={active}
                    className={`xds-vless-region${active ? " xds-is-active" : ""}`}
                    onClick={() => {
                      setSelectedRegionCode(option.pool.key);
                      profiles.select();
                    }}
                  >
                    {`${option.pool.shortCode} ${zh ? "区域" : "Region"}${option.pool.private ? (zh ? " · 专属" : " · Private") : ""}`}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
      {node ? (
        <div className="xds-vless-selected-node" title={node.address}>
          <code>{node.address}</code>
        </div>
      ) : null}
      <div className="xds-vless-profile-span">
        <VlessProfileOptions {...profiles} zh={zh} />
      </div>
      {!mobile ? qrContent : null}

      <div style={{ minWidth: 0 }}>
        {!uri ? (
          <p
            role="status"
            style={{
              color: "var(--text-secondary)",
              fontSize: "var(--fs-caption)",
              marginBottom: 8,
            }}
          >
            {accessPaused
              ? zh
                ? "用户配置同步已暂停，二维码与订阅链接暂不可用。恢复访问后会自动显示。"
                : "Configuration sync is paused. The QR code and subscription link will reappear when access is restored."
              : !proxyUuid
                ? zh
                  ? "连接凭据尚未就绪，就绪后会显示二维码。"
                  : "Connection credentials are pending. The QR code will appear when ready."
                : zh
                  ? "当前暂无已开放的区域入口。区域开放后会自动显示二维码和订阅链接。"
                  : "No regional entry is currently open. The QR code and subscription link will appear when a region opens."}
          </p>
        ) : null}
        {mobile && !uri ? (
          <XdsButton
            variant="primary"
            className="min-h-12 w-full"
            onClick={onRefresh}
          >
            {zh ? "刷新状态" : "Refresh"}
          </XdsButton>
        ) : (
          <div
            className={mobile ? "grid gap-2" : "xds-row"}
            style={{ gap: 8, flexWrap: "wrap" }}
          >
            <XdsButton
              variant="primary"
              size={mobile ? "md" : "sm"}
              className={mobile ? "min-h-12 w-full" : undefined}
              onClick={handleCopy}
              disabled={!uri}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied
                ? zh
                  ? "已复制"
                  : "Copied"
                : zh
                  ? "复制订阅链接"
                  : "Copy subscription link"}
            </XdsButton>
            {mobile ? (
              <a
                className="xds-btn xds-btn-secondary flex min-h-12 justify-center"
                href={XCONNECT_DOWNLOAD}
              >
                {zh ? "下载客户端" : "Download client"}
              </a>
            ) : (
              <XdsButton size="sm" onClick={handleDownload} disabled={!uri}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {zh ? "下载订阅链接" : "Download subscription"}
              </XdsButton>
            )}
          </div>
        )}
        {mobile && uri ? (
          <details className="mt-3">
            <summary className="min-h-11 cursor-pointer py-2">
              {zh ? "在另一台设备上扫码" : "Scan on another device"}
            </summary>
            {qrContent}
          </details>
        ) : null}
      </div>
    </XdsCardBody>
  );

  if (embedded)
    return (
      <div id="xds-vless" className="xds-vless-embedded">
        {cardBody}
      </div>
    );

  return (
    <XdsCard id="xds-vless">
      <XdsCardHead
        title={zh ? "VLESS 连接" : "VLESS connection"}
        description={
          zh
            ? "扫码或复制订阅链接，导入兼容的 VLESS 客户端。"
            : "Scan or copy the subscription link into a compatible VLESS client."
        }
        actions={
          uri ? (
            <XdsBadge tone="success">{zh ? "凭据已就绪" : "Ready"}</XdsBadge>
          ) : (
            <XdsBadge tone="warning">
              {zh ? "凭据未就绪" : "Not ready"}
            </XdsBadge>
          )
        }
      />
      {cardBody}
      <XdsCardFoot>
        <span className="xds-t-caption">
          {zh
            ? "凭据可独立于账户身份轮换。轮换后旧链接立即失效，已连接的客户端需重新导入。"
            : "Credentials rotate independently of account identity. Rotating invalidates the old link immediately."}
        </span>
      </XdsCardFoot>
    </XdsCard>
  );
}

/* ═══════════════════════════════════ 配额卡 ═══════════════════════════════════ */

export function QuotaCard({
  usage,
  policy,
  zh,
}: {
  usage?: AccountUsageSummary;
  policy?: AccountPolicy | null;
  zh: boolean;
}) {
  const percent = usage?.usagePercent;
  const assignedPlan =
    usage?.planAssignmentStatus === "assigned" && usage.currentPlan?.assigned
      ? usage.currentPlan
      : undefined;
  const defaultPlan = usage?.defaultPlan;
  const planName =
    assignedPlan?.displayName || defaultPlan?.displayName || "default";
  const isAssigned = Boolean(assignedPlan);
  const isNaturalMonth =
    (assignedPlan ?? defaultPlan)?.quotaCycle === "natural_month";
  const isUnlimited = assignedPlan?.unlimited === true;
  const planMaxQuota = currentPlanMaxQuota(usage);
  const quotaExhausted = usage?.quotaExhausted === true;
  const sync = accountSyncPresentation(usage, policy, zh);
  const highSpeedMaxQuota = usage?.highSpeedQuotaBytes;
  const hasDualBucket =
    isAssigned &&
    !isUnlimited &&
    typeof highSpeedMaxQuota === "number" &&
    Number.isFinite(highSpeedMaxQuota) &&
    highSpeedMaxQuota > 0;
  const highSpeedUsedBytes = hasDualBucket
    ? (usage?.highSpeedUsedBytes ??
      Math.max(
        0,
        highSpeedMaxQuota - (usage?.remainingHighSpeedQuota ?? highSpeedMaxQuota),
      ))
    : 0;
  const highSpeedPercent = hasDualBucket
    ? (usage?.highSpeedUsagePercent ??
      (highSpeedMaxQuota > 0 ? (highSpeedUsedBytes / highSpeedMaxQuota) * 100 : 0))
    : undefined;
  const vpsMaxQuota =
    typeof usage?.vpsQuotaBytes === "number" && usage.vpsQuotaBytes > 0
      ? usage.vpsQuotaBytes
      : planMaxQuota;
  const vpsUsedBytes = usage?.vpsUsedBytes ?? usage?.usedBytes;
  const vpsPercent = usage?.vpsUsagePercent ?? percent;
  const vpsRemainingQuota =
    typeof usage?.remainingVpsQuota === "number"
      ? usage.remainingVpsQuota
      : usage?.remainingIncludedQuota;
  const highSpeedOnlyExhausted =
    hasDualBucket &&
    usage?.highSpeedQuotaExhausted === true &&
    !quotaExhausted &&
    usage?.vpsQuotaExhausted !== true;
  return (
    <XdsCard>
      <XdsCardHead
        title={zh ? "月度配额" : "Monthly quota"}
        actions={
          <XdsBadge dot={false}>
            {zh ? "套餐" : "Plan"} {planName}
            {!isAssigned
              ? zh
                ? "（默认参考）"
                : " (default reference)"
              : null}{" "}
            · {zh ? "最大流量" : "Max"}{" "}
            {isUnlimited
              ? zh
                ? "无限制"
                : "Unlimited"
              : bytesOrDash(planMaxQuota)}
            {zh ? " / 月" : " / month"}
            {isNaturalMonth ? (zh ? " · 自然月" : " · Calendar month") : null}
          </XdsBadge>
        }
      />
      <XdsCardBody>
        <div className="xds-row-between" style={{ alignItems: "flex-end" }}>
          <div className="xds-stat-value" style={{ fontSize: "var(--fs-h1)" }}>
            {isUnlimited ? "∞" : isAssigned ? pct(hasDualBucket ? vpsPercent : percent) : DASH}
            {isAssigned && !isUnlimited ? (
              <span className="xds-unit">%</span>
            ) : null}
          </div>
          <span className="xds-t-caption xds-t-mono">
            {isAssigned
              ? hasDualBucket
                ? `${zh ? "VPS" : "VPS"} ${bytesOrDash(vpsUsedBytes)} / ${bytesOrDash(vpsMaxQuota)}`
                : `${bytesOrDash(usage?.usedBytes)} / ${isUnlimited ? (zh ? "无限制" : "Unlimited") : bytesOrDash(planMaxQuota)}`
              : `${zh ? "未分配" : "Unassigned"} · ${bytesOrDash(defaultPlan?.maxTrafficBytes)} ${zh ? "默认额度参考" : "default quota reference"}`}
          </span>
        </div>
        {hasDualBucket ? (
          <>
            <XdsMeter
              percent={highSpeedPercent}
              label={`${zh ? "高速流量 (Pro-EC2-Pool)" : "High-speed quota (Pro-EC2-Pool)"} · ${bytesOrDash(highSpeedUsedBytes)} / ${bytesOrDash(highSpeedMaxQuota)}`}
              className="xds-mt-12"
            />
            <XdsMeter
              percent={vpsPercent}
              label={`${zh ? "VPS 流量 (Media-Pool)" : "VPS quota (Media-Pool)"} · ${bytesOrDash(vpsUsedBytes)} / ${bytesOrDash(vpsMaxQuota)}`}
              className="xds-mt-12"
            />
          </>
        ) : (
          <XdsMeter
            percent={isAssigned && !isUnlimited ? percent : undefined}
            label={zh ? "月度配额" : "Monthly quota"}
            className="xds-mt-12"
          />
        )}
        <div className="xds-row-between" style={{ marginTop: 8 }}>
          <span className="xds-t-caption">
            {zh ? "剩余" : "Remaining"}{" "}
            {!isAssigned
              ? DASH
              : isUnlimited
                ? zh
                  ? "无限制"
                  : "Unlimited"
                : hasDualBucket
                  ? `${zh ? "高速" : "High-speed"} ${bytesOrDash(usage?.remainingHighSpeedQuota)} · VPS ${bytesOrDash(vpsRemainingQuota)}`
                  : bytesOrDash(usage?.remainingIncludedQuota)}
          </span>
          <span className="xds-t-caption">
            {zh ? "本期重置" : "Resets"} {dateOrDash(usage?.periodEnd)}
          </span>
        </div>

        {highSpeedOnlyExhausted ? (
          <div
            role="status"
            className="xds-t-caption"
            style={{
              marginTop: 12,
              padding: "10px 12px",
              border: "1px solid var(--border-subtle, #e2e8f0)",
              borderRadius: "var(--r-md)",
              background: "var(--surface-subtle, rgba(148, 163, 184, 0.1))",
            }}
          >
            {zh
              ? "高速流量（Pro-EC2-Pool）已用尽，VPS 流量（Media-Pool）仍可继续使用。"
              : "High-speed quota (Pro-EC2-Pool) is exhausted; VPS quota (Media-Pool) remains available."}
          </div>
        ) : null}

        {quotaExhausted ? (
          <div
            role="status"
            className="xds-t-caption"
            style={{
              marginTop: 12,
              padding: "10px 12px",
              border: "1px solid var(--danger-border)",
              borderRadius: "var(--r-md)",
              background: "var(--danger-bg)",
              color: "var(--danger)",
            }}
          >
            {zh
              ? "本月配额已用尽，用户配置同步已暂停。可通过升级套餐恢复；新套餐支付成功并生效后，按新额度恢复访问。配额续期或调整后也会自动恢复。"
              : "This month’s quota is exhausted and configuration sync is paused. Upgrade your plan to restore access once payment is confirmed and the new quota takes effect. Access also resumes after quota renewal or adjustment."}
          </div>
        ) : null}

        <div className="xds-divider" style={{ margin: "20px 0" }} />

        <div className="xds-sec-row">
          <span className="xds-t-caption">{zh ? "余额" : "Balance"}</span>
          <span className="xds-t-mono xds-t-body-sm">
            {typeof usage?.currentBalance === "number"
              ? usage.currentBalance.toFixed(2)
              : DASH}
          </span>
        </div>
        <div className="xds-sec-row">
          <span className="xds-t-caption">
            {zh ? "策略组" : "Policy groups"}
          </span>
          <span className="xds-t-caption xds-subtle">{sync.groupsLabel}</span>
        </div>
        <div className="xds-sec-row">
          <span className="xds-t-caption">
            {zh ? "同步状态" : "Sync state"}
          </span>
          {usage ? (
            <XdsBadge tone={sync.tone}>{sync.label}</XdsBadge>
          ) : (
            <span className="xds-t-caption xds-subtle">{DASH}</span>
          )}
        </div>
        <div className="xds-sec-row">
          <span className="xds-t-caption">
            {zh ? "统计延迟" : "Sync delay"}
          </span>
          <span className="xds-t-mono xds-t-caption">{sync.delayLabel}</span>
        </div>

        <BoundaryLink
          href="/panel/subscription"
          className="xds-btn xds-btn-secondary xds-btn-block"
          style={{ marginTop: 16 }}
        >
          {zh ? "管理订阅与配额" : "Manage subscription and quota"}
        </BoundaryLink>
      </XdsCardBody>
    </XdsCard>
  );
}

/* ═══════════════════════════════════ 实时流量 ═══════════════════════════════════ */

export function UsageCard({
  breakdown,
  sourceOfTruth,
  hasTraffic,
  zh,
}: {
  breakdown: { last1Hour: number; last24Hours: number; monthToDate: number };
  sourceOfTruth?: string;
  hasTraffic: boolean;
  zh: boolean;
}) {
  return (
    <XdsCard>
      <XdsCardHead
        title={zh ? "实时流量" : "Live traffic"}
        description={
          zh
            ? `用量由 accounts.svc.plus 汇总，不以本地客户端计数为准 · 数据源 ${sourceOfTruth || DASH}`
            : `Aggregated by accounts.svc.plus, not the local client · source ${sourceOfTruth || DASH}`
        }
      />
      <XdsCardBody>
        <div className="xds-grid xds-g-3" style={{ gap: 20 }}>
          <div>
            <div className="xds-stat-label">
              {zh ? "最近 1 小时" : "Last hour"}
            </div>
            <div className="xds-stat-value">
              {formatBytes(breakdown.last1Hour)}
            </div>
          </div>
          <div>
            <div className="xds-stat-label">
              {zh ? "最近 24 小时" : "Last 24 hours"}
            </div>
            <div className="xds-stat-value">
              {formatBytes(breakdown.last24Hours)}
            </div>
          </div>
          <div>
            <div className="xds-stat-label">
              {zh ? "本月合计" : "Month to date"}
            </div>
            <div className="xds-stat-value">
              {formatBytes(breakdown.monthToDate)}
            </div>
          </div>
        </div>

        {!hasTraffic ? (
          <div
            style={{
              marginTop: 20,
              borderTop: "1px solid var(--border-subtle)",
              paddingTop: 16,
            }}
          >
            {/* 空态必须带出口 —— 原版这里是一片空白，读起来像页面坏了 */}
            <XdsEmpty
              icon={<Activity className="h-9 w-9" />}
              title={zh ? "还没有流量数据" : "No traffic yet"}
              description={
                zh
                  ? "完成第 3 步验证连接后，这里会显示按分钟聚合的用量。"
                  : "Once step 3 is verified, per-minute usage shows up here."
              }
              action={
                <a
                  href="#xds-vless"
                  className="xds-btn xds-btn-secondary xds-btn-sm"
                >
                  {zh ? "查看连接凭据" : "View credentials"}
                </a>
              }
            />
          </div>
        ) : null}
      </XdsCardBody>
    </XdsCard>
  );
}

/* ═══════════════════════════════ 区域入口与 pool ═══════════════════════════════ */

export function NodesTable({
  zh,
  pools,
  isLoading,
  error,
}: {
  zh: boolean;
  pools: RegionalPool[];
  isLoading?: boolean;
  error?: Error;
}) {
  const groupedPools = groupRegionalPools(pools);

  return (
    <XdsCard id="xds-nodes">
      <XdsCardHead
        title={zh ? "区域入口" : "Regional entry points"}
        description={
          zh
            ? "仅展示区域入口域名、开放状态与 pool 数量，不展示具体运行节点。未开放的区域不会出现在用户的连接选择器中。"
            : "Shows regional entry domains, whether each is open to users, and pool counts only; individual runtime nodes are not displayed. A closed region is not offered in the user connection selector."
        }
        actions={
          <XdsBadge dot={false}>
            {isLoading || error ? DASH : pools.length}
          </XdsBadge>
        }
      />
      <div className="xds-scroll-x">
        <table className="xds-table">
          <thead>
            <tr>
              <th>{zh ? "区域" : "Region"}</th>
              <th>{zh ? "区域代码" : "Region code"}</th>
              <th>{zh ? "区域入口" : "Regional entry point"}</th>
              <th>{zh ? "是否向用户开放" : "Open to users"}</th>
              <th>{zh ? "关闭原因" : "Closure reasons"}</th>
              <th style={{ textAlign: "right" }}>
                {zh ? "Pool 数量" : "Pools"}
              </th>
            </tr>
          </thead>
          <tbody>
            {(isLoading || error || pools.length === 0) && (
              <tr>
                <td colSpan={6} role={error ? "alert" : "status"}>
                  {isLoading
                    ? zh
                      ? "加载中…"
                      : "Loading…"
                    : error
                      ? zh
                        ? "区域入口加载失败"
                        : "Unable to load regional entries"
                      : zh
                        ? "暂无已注册的区域入口"
                        : "No registered regional entries"}
                </td>
              </tr>
            )}
          </tbody>
          {groupedPools.map(({ group, teamId, pools: groupPools }) => (
            <tbody key={`${group}:${teamId ?? ""}`}>
              <tr key={`group-${group}`}>
                <th
                  scope="rowgroup"
                  colSpan={6}
                  className="xds-subtle"
                  style={{ textAlign: "left" }}
                >
                  {regionalResourceGroupLabel(group)}
                  {teamId ? ` · ${teamId}` : ""}
                </th>
              </tr>
              {groupPools.map((pool) => (
                <tr key={pool.key}>
                  <td style={{ fontWeight: 500 }}>
                    {zh ? pool.zhName : pool.enName}
                  </td>
                  <td className="xds-t-mono xds-subtle">{pool.code}</td>
                  <td className="xds-t-mono xds-subtle">{pool.entry}</td>
                  <td>
                    <XdsBadge tone={pool.openToUsers ? "success" : "neutral"}>
                      {pool.openToUsers
                        ? zh
                          ? "已开放"
                          : "Open"
                        : zh
                          ? "未开放"
                          : "Closed"}
                    </XdsBadge>
                  </td>
                  <td className="xds-subtle">
                    {pool.openToUsers
                      ? DASH
                      : pool.closedReasons?.length
                        ? pool.closedReasons
                            .map((reason) =>
                              regionalClosureReasonLabel(reason, zh),
                            )
                            .join("；")
                        : zh
                          ? "服务端未提供原因"
                          : "Reason not provided by server"}
                  </td>
                  <td style={{ textAlign: "right" }}>{pool.poolCount}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      <XdsCardFoot>
        <div className="xds-row-between">
          <span className="xds-t-caption">
            {zh
              ? `显示 ${pools.length} 个区域 pool`
              : `${pools.length} regional pools`}
          </span>
          <BoundaryLink href="/docs" className="xds-link-arrow xds-t-caption">
            {zh ? "区域入口说明" : "Regional entry point guide"}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </BoundaryLink>
        </div>
      </XdsCardFoot>
    </XdsCard>
  );
}
