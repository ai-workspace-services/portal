"use client";

import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CalendarDays,
  ChevronDown,
  Download,
  FileUp,
  Gauge,
  Search,
  ShieldCheck,
  UsersRound,
  X,
} from "lucide-react";

import Card from "../../components/Card";
import { GoogleSheetsSyncCard } from "./GoogleSheetsSyncCard";

export type ManagedUser = {
  id: string;
  email: string;
  username?: string;
  name?: string;
  role?: string;
  groups?: string[];
  active?: boolean;
  archivedAt?: string | null;
  proxyAccessState?: "active" | "paused";
  created_at?: string;
  subscriptionValidFrom?: string | null;
  subscriptionValidUntil?: string | null;
  subscriptionRecord?: SubscriptionRecord;
  temporaryUnlimited?: boolean;
  subscriptionActive?: boolean;
  subscriptionKind?: string;
  subscriptionProvider?: string;
  subscriptionPlanId?: string;
  subscriptionStatus?: string;
  subscriptionStartsAt?: string | null;
  subscriptionExpiresAt?: string | null;
  subscriptionEnvironment?: string;
  subscriptionGranted?: boolean;
};
export type CreateManagedUserInput = {
  email: string;
  uuid: string;
  groups: string[];
};
export type AdminPlanGroupUpdate = {
  userId: string;
  planId?: "FREE" | "PLUS" | "UNLIMITED-BETA";
  groups?: string[];
  validFrom?: string | null;
  validUntil?: string | null;
};
export type SubscriptionRecord = {
  planCode?: string;
  userId: string;
  subscriptionType: string;
  monthlyQuotaBytes: number;
  annualQuotaBytes: number;
  feeMinor: number;
  paymentStatus: string;
  note: string;
  validFrom?: string | null;
  validUntil?: string | null;
};
export type AdminPlanGroupPreview = {
  noChanges?: boolean;
  skipped?: Array<{ row: number; email: string; reason: string }>;
  requestId: string;
  previewToken: string;
  expiresAt: string;
  changes: Array<{
    userId: string;
    planId: string;
    usedBytesPreserved: number;
    remainingIncludedQuota: number;
    configurationSyncWillPause: boolean;
    before?: {
      subscriptionRecord?: SubscriptionRecord;
      includedQuotaBytes?: number;
    };
    after?: {
      validFrom?: string | null;
      validUntil?: string | null;
      includedQuotaBytes?: number;
      subscriptionRecord?: SubscriptionRecord;
    };
  }>;
};
type PlanGroupChangeScope = "single" | "batch";

type Props = {
  initialUserId?: string;
  users?: ManagedUser[];
  isLoading?: boolean;
  pendingUserIds?: Set<string>;
  canEditRoles: boolean;
  canCreateCustomUser?: boolean;
  onRoleChange?: (userId: string, role: string) => void;
  onPauseUser?: (userId: string) => void;
  onResumeUser?: (userId: string) => void;
  onDeleteUser?: (userId: string) => void;
  onRenewUuid?: (userId: string) => void;
  onManageBlacklist?: () => void;
  onCreateCustomUser?: (input: CreateManagedUserInput) => Promise<void> | void;
  onGroupsChange?: (userId: string, groups: string[]) => void;
  onPlanGroupPreview?: (
    scope: PlanGroupChangeScope,
    updates: AdminPlanGroupUpdate[],
    reason: string,
  ) => Promise<AdminPlanGroupPreview>;
  onPlanGroupApply?: (
    scope: PlanGroupChangeScope,
    updates: AdminPlanGroupUpdate[],
    requestId: string,
    previewToken: string,
    reason: string,
  ) => Promise<void>;
  onSubscriptionRecordsImport?: (
    csv: string,
    reason: string,
  ) => Promise<AdminPlanGroupPreview>;
  onSubscriptionRecordsExport?: () => Promise<string>;
  pendingGroupUserIds?: Set<string>;
};
type SegmentId =
  | "free"
  | "subscribed"
  | "payg"
  | "monthly"
  | "yearly"
  | "unlimited"
  | "internal"
  | "paused"
  | "archived";
type Segment = {
  id: SegmentId;
  label: string;
  value: string;
  parent?: SegmentId;
  description: string;
};

export const MONTHLY_FREE_QUOTA_LIMIT_GROUP = "segment:quota:free-3gb";
export const MONTHLY_PLUS_QUOTA_LIMIT_GROUP = "segment:quota:plus-20gb";
export const MONTHLY_UNLIMITED_BETA_GROUP = "segment:quota:unlimited-beta";
const SUBSCRIPTION_UNLIMITED_OVERRIDE_GROUP =
  "segment:subscription:unlimited";
const MONTHLY_QUOTA_GROUP_OPTIONS = [
  { value: "", label: "不参与月度限流" },
  { value: MONTHLY_FREE_QUOTA_LIMIT_GROUP, label: "Free" },
  { value: MONTHLY_PLUS_QUOTA_LIMIT_GROUP, label: "Plus" },
  { value: MONTHLY_UNLIMITED_BETA_GROUP, label: "无限制（内测分组）" },
] as const;
type MonthlyQuotaGroup = (typeof MONTHLY_QUOTA_GROUP_OPTIONS)[number]["value"];
const PLAN_ID_BY_GROUP: Record<
  Exclude<MonthlyQuotaGroup, "">,
  AdminPlanGroupUpdate["planId"]
> = {
  [MONTHLY_FREE_QUOTA_LIMIT_GROUP]: "FREE",
  [MONTHLY_PLUS_QUOTA_LIMIT_GROUP]: "PLUS",
  [MONTHLY_UNLIMITED_BETA_GROUP]: "UNLIMITED-BETA",
};
const PLAN_LABEL_BY_ID: Record<
  NonNullable<AdminPlanGroupUpdate["planId"]>,
  string
> = {
  FREE: "Free",
  PLUS: "Plus",
  "UNLIMITED-BETA": "Unlimited Beta",
};

type PlanGroupDialogState = {
  scope: PlanGroupChangeScope;
  updates: AdminPlanGroupUpdate[];
  reason: string;
  validFrom: string;
  validUntil: string;
  importedCSV?: boolean;
  clearEmptyDates?: boolean;
  preview?: AdminPlanGroupPreview;
  busy?: boolean;
  error?: string;
};

const SEGMENTS: Segment[] = [
  {
    id: "free",
    label: "Free 用户",
    value: "segment:free",
    description: "免费使用基础功能的用户",
  },
  {
    id: "subscribed",
    label: "订阅用户",
    value: "segment:subscribed",
    description: "付费订阅产品的用户",
  },
  {
    id: "payg",
    label: "Pay as you go",
    value: "segment:subscription:payg",
    parent: "subscribed",
    description: "按量计费用户",
  },
  {
    id: "monthly",
    label: "月付",
    value: "segment:subscription:monthly",
    parent: "subscribed",
    description: "月度订阅用户",
  },
  {
    id: "yearly",
    label: "年付",
    value: "segment:subscription:yearly",
    parent: "subscribed",
    description: "年度订阅用户",
  },
  {
    id: "unlimited",
    label: "不限量",
    value: SUBSCRIPTION_UNLIMITED_OVERRIDE_GROUP,
    parent: "subscribed",
    description: "临时人工不限量覆盖；月付/年付、原配额及有效期保持不变",
  },
  {
    id: "internal",
    label: "内部用户",
    value: "segment:internal",
    description: "公司内部员工及协作者",
  },
  {
    id: "paused",
    label: "暂停用户",
    value: "segment:paused",
    description: "代理或账户访问已暂停的用户",
  },
  {
    id: "archived",
    label: "归档（黑名单）",
    value: "segment:archived",
    description: "已归档或列入黑名单的用户",
  },
];
const LEGACY: Record<SegmentId, string[]> = {
  free: ["segment:registered"],
  subscribed: ["segment:subscribed"],
  payg: ["segment:payg"],
  monthly: ["segment:monthly"],
  yearly: ["segment:yearly"],
  unlimited: [],
  internal: ["segment:operations", "segment:beta"],
  paused: [],
  archived: [],
};

const parseGroupList = (input: string): string[] =>
  Array.from(
    new Set(
      input
        .split(/[\n,，]/)
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  );
const nameOf = (user: ManagedUser): string =>
  user.username?.trim() || user.name?.trim() || user.email?.trim() || "—";
const isArchivedUser = (user: ManagedUser): boolean =>
  Boolean(user.archivedAt?.trim()) || user.active === false;

const isInternalUser = (user: ManagedUser): boolean => {
  const groups = user.groups ?? [];
  return (
    groups.includes("segment:internal") ||
    LEGACY.internal.some((value) => groups.includes(value))
  );
};

const hasExplicitOrRecordSubscription = (user: ManagedUser): boolean => {
  const groups = user.groups ?? [];
  const record = user.subscriptionRecord;
  if (
    record &&
    (groups.includes("segment:subscription:listed") ||
      groups.includes(MONTHLY_PLUS_QUOTA_LIMIT_GROUP) ||
      record.planCode === "CUSTOM") &&
    (!record.validFrom || Date.parse(record.validFrom) <= Date.now()) &&
    (!record.validUntil ||
      Date.parse(record.validUntil.slice(0, 10)) + 86400000 > Date.now()) &&
    ["paid", "已付费", "已支付"].includes(
      record.paymentStatus.trim().toLowerCase(),
    ) &&
    ["month", "year", "payg"].includes(record.subscriptionType)
  ) {
    return true;
  }
  return (
    groups.includes("segment:subscribed") ||
    LEGACY.subscribed.some((value) => groups.includes(value)) ||
    groups.includes("segment:subscription:monthly") ||
    LEGACY.monthly.some((value) => groups.includes(value)) ||
    groups.includes("segment:subscription:yearly") ||
    LEGACY.yearly.some((value) => groups.includes(value)) ||
    groups.includes("segment:subscription:payg") ||
    LEGACY.payg.some((value) => groups.includes(value))
  );
};

const isSubscribedUser = (user: ManagedUser): boolean =>
  typeof user.subscriptionActive === "boolean"
    ? user.subscriptionActive
    : hasExplicitOrRecordSubscription(user);

const hasSegment = (user: ManagedUser, segment: Segment): boolean => {
  const groups = user.groups ?? [];
  if (segment.id === "archived") return isArchivedUser(user);
  if (segment.id === "paused")
    return !isArchivedUser(user) && user.proxyAccessState === "paused";
  if (segment.id === "internal") return isInternalUser(user);
  if (segment.id === "unlimited")
    return (
      user.temporaryUnlimited === true ||
      groups.includes(SUBSCRIPTION_UNLIMITED_OVERRIDE_GROUP)
    );
  if (segment.id === "subscribed") return isSubscribedUser(user);
  if (segment.id === "free") {
    return (
      !isArchivedUser(user) &&
      !isSubscribedUser(user) &&
      !isInternalUser(user) &&
      user.temporaryUnlimited !== true
    );
  }
  const kind = user.subscriptionKind?.trim().toLowerCase();
  if (isSubscribedUser(user) && kind) {
    if (segment.id === "monthly" && kind === "month") return true;
    if (segment.id === "yearly" && kind === "year") return true;
    if (segment.id === "payg" && kind === "payg") return true;
  }
  const record = user.subscriptionRecord;
  if (
    record &&
    (groups.includes("segment:subscription:listed") ||
      groups.includes(MONTHLY_PLUS_QUOTA_LIMIT_GROUP) ||
      (record.planCode === "CUSTOM" &&
        (!record.validFrom || Date.parse(record.validFrom) <= Date.now()) &&
        (!record.validUntil ||
          Date.parse(record.validUntil.slice(0, 10)) + 86400000 >
            Date.now()))) &&
    ["paid", "已付费", "已支付"].includes(
      record.paymentStatus.trim().toLowerCase(),
    )
  ) {
    if (segment.id === "monthly") return record.subscriptionType === "month";
    if (segment.id === "yearly") return record.subscriptionType === "year";
    if (segment.id === "payg") return record.subscriptionType === "payg";
  }
  return (
    groups.includes(segment.value) ||
    LEGACY[segment.id].some((value) => groups.includes(value))
  );
};
const monthlyQuotaGroupOf = (user: ManagedUser): MonthlyQuotaGroup =>
  (
    [
      MONTHLY_UNLIMITED_BETA_GROUP,
      MONTHLY_PLUS_QUOTA_LIMIT_GROUP,
      MONTHLY_FREE_QUOTA_LIMIT_GROUP,
    ] as const
  ).find((value) => (user.groups ?? []).includes(value)) ?? "";
const primarySegment = (user: ManagedUser): Segment =>
  SEGMENTS.find((segment) => segment.parent && hasSegment(user, segment)) ??
  SEGMENTS.find((segment) => hasSegment(user, segment)) ??
  SEGMENTS[0];
const formatDate = (value?: string | null): string =>
  value ? new Date(value).toLocaleDateString("zh-CN") : "—";
const formatQuotaBytes = (value: number): string =>
  `${Number((value / 1024 ** 3).toFixed(1))} GiB`;

function Donut({ automatic, manual }: { automatic: number; manual: number }) {
  const percent = Math.round((automatic / (automatic + manual || 1)) * 100);
  return (
    <div
      className="flex items-center gap-3"
      aria-label={`自动分配 ${percent}%，手动覆盖 ${100 - percent}%`}
    >
      <div
        className="grid h-20 w-20 place-items-center rounded-full"
        style={{
          background: `conic-gradient(var(--color-primary) 0 ${percent}%, #d8b4fe ${percent}% 100%)`,
        }}
      >
        <div className="grid h-14 w-14 place-items-center rounded-full bg-white text-center">
          <span className="text-sm font-semibold text-[var(--color-heading)]">
            {percent}%
          </span>
          <span className="text-eyebrow text-[var(--color-text-muted)]">
            自动
          </span>
        </div>
      </div>
      <div className="space-y-1 text-xs text-[var(--color-text-muted)]">
        <p>
          <i className="mr-1 inline-block h-2 w-2 rounded-full bg-[var(--color-primary)] dark:bg-[var(--color-action)]" />
          自动（规则）{automatic}
        </p>
        <p>
          <i className="mr-1 inline-block h-2 w-2 rounded-full bg-purple-300" />
          手动覆盖 {manual}
        </p>
      </div>
    </div>
  );
}

function UserGroupManagement({
  initialUserId,
  users,
  isLoading = false,
  canEditRoles,
  canCreateCustomUser = false,
  onManageBlacklist,
  onCreateCustomUser,
  onGroupsChange,
  onPlanGroupPreview,
  onPlanGroupApply,
  onSubscriptionRecordsImport,
  onSubscriptionRecordsExport,
  pendingGroupUserIds,
}: Props) {
  const data = useMemo(() => users ?? [], [users]);
  const pending = pendingGroupUserIds ?? new Set<string>();
  const importInputRef = useRef<HTMLInputElement>(null);
  const [segmentId, setSegmentId] = useState<SegmentId | "all">("all");
  const [hiddenSegmentIds, setHiddenSegmentIds] = useState<Set<SegmentId>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      const raw = window.localStorage.getItem("xworkmate.userGroupManagement.hiddenSegments");
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed as SegmentId[]) : new Set();
    } catch {
      return new Set();
    }
  });
  const [showSegmentFilter, setShowSegmentFilter] = useState(false);
  const toggleSegmentVisibility = (id: SegmentId) => {
    setHiddenSegmentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        window.localStorage.setItem(
          "xworkmate.userGroupManagement.hiddenSegments",
          JSON.stringify(Array.from(next)),
        );
      } catch {
        // ignore storage errors
      }
      if (next.has(id) && segmentId === id) {
        setSegmentId("all");
      }
      return next;
    });
  };
  const visibleSegments = SEGMENTS.filter((item) => !hiddenSegmentIds.has(item.id));
  const [selectedUserId, setSelectedUserId] = useState(initialUserId);
  const [query, setQuery] = useState("");
  const [quotaQuery, setQuotaQuery] = useState("");
  const [source, setSource] = useState<"all" | "manual" | "automatic">("all");
  const [override, setOverride] = useState(true);
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [selectedQuotaUserIds, setSelectedQuotaUserIds] = useState<Set<string>>(
    new Set(),
  );
  const [batchQuotaGroup, setBatchQuotaGroup] = useState<MonthlyQuotaGroup>("");
  const [planGroupDialog, setPlanGroupDialog] =
    useState<PlanGroupDialogState>();
  const [benefit, setBenefit] = useState("高级版套餐");
  const [email, setEmail] = useState("");
  const [uuid, setUuid] = useState("");
  const [groups, setGroups] = useState("");
  const [creating, setCreating] = useState(false);
  const [importingMembers, setImportingMembers] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "error" | "warning" | "info";
    text: string;
  }>();
  const [createError, setCreateError] = useState<string>();

  const segment = SEGMENTS.find((item) => item.id === segmentId) ?? SEGMENTS[0];
  const members = useMemo(
    () => segmentId === "all" ? data : data.filter((user) => hasSegment(user, segment)),
    [data, segment, segmentId],
  );
  const visibleUsers = useMemo(
    () =>
      members.filter((user) => {
        const matched =
          !query.trim() ||
          [user.email, user.username, user.name, user.id]
            .filter(Boolean)
            .some((value) =>
              value?.toLowerCase().includes(query.trim().toLowerCase()),
            );
        const isManual = (user.groups ?? []).some((group) =>
          group.startsWith("segment:"),
        );
        return (
          matched &&
          (source === "all" || (source === "manual" ? isManual : !isManual))
        );
      }),
    [members, query, source],
  );
  const quotaLimitUsers = useMemo(
    () =>
      data.filter((user) => {
        if (!quotaQuery.trim()) return true;
        const normalizedQuery = quotaQuery.trim().toLowerCase();
        return [user.email, user.username, user.name, user.id]
          .filter(Boolean)
          .some((value) => value?.toLowerCase().includes(normalizedQuery));
      }),
    [data, quotaQuery],
  );
  const selectedUser =
    visibleUsers.find((user) => user.id === selectedUserId) ?? visibleUsers[0];
  useEffect(() => {
    if (initialUserId) {
      setSegmentId("all");
      setSelectedUserId(initialUserId);
      setQuery("");
      setSource("all");
    }
  }, [initialUserId]);
  const automatic = members.filter(
    (user) =>
      !(user.groups ?? []).some((group) => group.startsWith("segment:")),
  ).length;
  const manual = members.length - automatic;
  useEffect(() => {
    if (!selectedUserId && visibleUsers[0])
      setSelectedUserId(visibleUsers[0].id);
  }, [selectedUserId, visibleUsers]);
  useEffect(() => {
    setValidFrom(selectedUser?.subscriptionValidFrom?.slice(0, 10) ?? "");
    setValidUntil(selectedUser?.subscriptionValidUntil?.slice(0, 10) ?? "");
    setOverride(true);
  }, [selectedUser]);

  const changeGroup = (nextSegment: Segment) => {
    if (!selectedUser || !onGroupsChange || !canEditRoles) return;
    if (nextSegment.id === "unlimited") {
      onGroupsChange(
        selectedUser.id,
        Array.from(
          new Set([
            ...(selectedUser.groups ?? []),
            SUBSCRIPTION_UNLIMITED_OVERRIDE_GROUP,
          ]),
        ),
      );
      return;
    }
    const base = (selectedUser.groups ?? []).filter(
      (group) =>
        !group.startsWith("segment:") ||
        group === SUBSCRIPTION_UNLIMITED_OVERRIDE_GROUP ||
        group.startsWith("segment:quota:"),
    );
    const parent = SEGMENTS.find((item) => item.id === "subscribed")!;
    onGroupsChange(
      selectedUser.id,
      nextSegment.parent === "subscribed"
        ? [...base, parent.value, nextSegment.value]
        : [...base, nextSegment.value],
    );
  };
  const requestMonthlyQuotaChange = (
    user: ManagedUser,
    nextGroup: MonthlyQuotaGroup,
  ) => {
    if (!onPlanGroupPreview || !onPlanGroupApply || !canEditRoles || !nextGroup)
      return;
    const planId = PLAN_ID_BY_GROUP[nextGroup];
    setPlanGroupDialog({
      scope: "single",
      updates: [{ userId: user.id, planId }],
      reason: "",
      validFrom,
      validUntil,
    });
  };
  const toggleQuotaUserSelection = (userId: string, checked: boolean) => {
    setSelectedQuotaUserIds((current) => {
      const next = new Set(current);
      if (checked) next.add(userId);
      else next.delete(userId);
      return next;
    });
  };
  const allQuotaUsersSelected =
    quotaLimitUsers.length > 0 &&
    quotaLimitUsers.every((user) => selectedQuotaUserIds.has(user.id));
  const toggleAllQuotaUsers = (checked: boolean) => {
    setSelectedQuotaUserIds((current) => {
      const next = new Set(current);
      quotaLimitUsers.forEach((user) => {
        if (checked) next.add(user.id);
        else next.delete(user.id);
      });
      return next;
    });
  };
  const stageBatchPlanGroupChange = () => {
    if (
      !onPlanGroupPreview ||
      !onPlanGroupApply ||
      !canEditRoles ||
      selectedQuotaUserIds.size === 0 ||
      !batchQuotaGroup
    )
      return;
    const updates: AdminPlanGroupUpdate[] = quotaLimitUsers
      .filter((user) => selectedQuotaUserIds.has(user.id))
      .map((user) => ({
        userId: user.id,
        planId: PLAN_ID_BY_GROUP[batchQuotaGroup],
      }));
    if (updates.length === 0) return;
    setPlanGroupDialog({
      scope: "batch",
      updates,
      reason: "",
      validFrom: "",
      validUntil: "",
    });
  };
  const stageSubscriptionValidityChange = () => {
    if (
      !selectedUser ||
      !onPlanGroupPreview ||
      !onPlanGroupApply ||
      !canEditRoles
    )
      return;
    setPlanGroupDialog({
      scope: "single",
      updates: [
        {
          userId: selectedUser.id,
          groups: [...(selectedUser.groups ?? [])],
          validFrom: validFrom || null,
          validUntil: validUntil || null,
        },
      ],
      reason: "",
      validFrom,
      validUntil,
      clearEmptyDates: true,
    });
  };
  const previewPlanGroupChange = async () => {
    if (!planGroupDialog || !onPlanGroupPreview) return;
    const reason = planGroupDialog.reason.trim();
    if (!reason) {
      setPlanGroupDialog((current) =>
        current ? { ...current, error: "请填写变更理由" } : current,
      );
      return;
    }
    if (
      planGroupDialog.validFrom &&
      planGroupDialog.validUntil &&
      planGroupDialog.validUntil < planGroupDialog.validFrom
    ) {
      setPlanGroupDialog((current) =>
        current ? { ...current, error: "结束日期不能早于开始日期" } : current,
      );
      return;
    }
    const updates = planGroupDialog.updates.map((update) => ({
      ...update,
      ...(planGroupDialog.clearEmptyDates
        ? {
            validFrom: planGroupDialog.validFrom || null,
            validUntil: planGroupDialog.validUntil || null,
          }
        : {
            ...(planGroupDialog.validFrom
              ? { validFrom: planGroupDialog.validFrom }
              : {}),
            ...(planGroupDialog.validUntil
              ? { validUntil: planGroupDialog.validUntil }
              : {}),
          }),
    }));
    setPlanGroupDialog((current) =>
      current ? { ...current, busy: true, error: undefined } : current,
    );
    try {
      const preview = await onPlanGroupPreview(
        planGroupDialog.scope,
        updates,
        reason,
      );
      setPlanGroupDialog((current) =>
        current
          ? { ...current, updates, preview, busy: false, error: undefined }
          : current,
      );
    } catch (error) {
      setPlanGroupDialog((current) =>
        current
          ? {
              ...current,
              busy: false,
              error: error instanceof Error ? error.message : "预览失败",
            }
          : current,
      );
    }
  };
  const confirmPlanGroupChange = async () => {
    if (!planGroupDialog?.preview || !onPlanGroupApply) return;
    setPlanGroupDialog((current) =>
      current ? { ...current, busy: true, error: undefined } : current,
    );
    try {
      await onPlanGroupApply(
        planGroupDialog.scope,
        planGroupDialog.updates,
        planGroupDialog.preview.requestId,
        planGroupDialog.preview.previewToken,
        planGroupDialog.reason.trim(),
      );
      if (planGroupDialog.scope === "batch") {
        setSelectedQuotaUserIds(new Set());
        setBatchQuotaGroup("");
      }
      setPlanGroupDialog(undefined);
    } catch (error) {
      setPlanGroupDialog((current) =>
        current
          ? {
              ...current,
              busy: false,
              error: error instanceof Error ? error.message : "应用失败",
            }
          : current,
      );
    }
  };
  const createUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!onCreateCustomUser) return;
    const parsed = parseGroupList(groups);
    if (!email.trim() || !uuid.trim() || parsed.length === 0) {
      setCreateError("请填写邮箱、UUID 和至少一个分组");
      return;
    }
    setCreating(true);
    setNotice(undefined);
    setCreateError(undefined);
    try {
      await onCreateCustomUser({
        email: email.trim(),
        uuid: uuid.trim(),
        groups: parsed,
      });
      setNotice({ kind: "info", text: "用户创建成功" });
      setEmail("");
      setUuid("");
      setGroups("");
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "创建失败");
    } finally {
      setCreating(false);
    }
  };

  const exportMembers = async () => {
    if (!onSubscriptionRecordsExport) return;
    try {
      const csv = await onSubscriptionRecordsExport();
      const downloadUrl = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = "subscription-records.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "导出失败",
      });
    }
  };

  const showImportPreview = (
    preview: AdminPlanGroupPreview,
    reason: string,
  ) => {
    const skippedCount = preview.skipped?.length ?? 0;
    const skippedText =
      preview.skipped
        ?.map((row) => `第 ${row.row} 行 ${row.email}：账号不存在`)
        .join("；") ?? "";
    const noChangeSuffix =
      preview.noChanges || preview.changes.length === 0
        ? skippedCount > 0 && preview.changes.length === 0
          ? " 未匹配到可导入的已注册账号，未打开应用弹窗。"
          : " 所有匹配账号与系统记录一致，无需更新。"
        : "";
    setNotice({
      kind:
        skippedCount > 0 && preview.changes.length === 0
          ? "warning"
          : "info",
      text: `变化 ${preview.changes.length} 条；跳过 ${skippedCount} 条。${skippedText}${noChangeSuffix}`,
    });
    if (preview.noChanges || preview.changes.length === 0) return;
    setPlanGroupDialog({
      scope: "batch",
      reason,
      validFrom: "",
      validUntil: "",
      importedCSV: true,
      updates: preview.changes.map((change) => ({
        userId: change.userId,
        planId: change.planId as AdminPlanGroupUpdate["planId"],
      })),
      preview,
    });
  };
  const importMembers = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onSubscriptionRecordsImport) return;
    setImportingMembers(true);
    setNotice(undefined);
    try {
      const reason =
        "按邮箱覆盖匹配账户的订阅记录，跳过不存在的邮箱并保留覆盖历史";
      const preview = await onSubscriptionRecordsImport(
        await file.text(),
        reason,
      );
      showImportPreview(preview, reason);
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "导入失败",
      });
    } finally {
      setImportingMembers(false);
    }
  };

  return (
    <Card>
      <div className="space-y-5">
        <header className="flex flex-col gap-4 border-b border-[color:var(--color-surface-border)] pb-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-[var(--color-heading)]">
              用户组标签
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              按用户分组管理订阅权益，并保留自动规则与人工覆盖的来源。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onManageBlacklist}
              className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm text-[var(--color-text-muted)] hover:bg-slate-50"
            >
              管理黑名单
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".csv,.tsv,text/csv,text/tab-separated-values"
              onChange={importMembers}
              disabled={!onSubscriptionRecordsImport || importingMembers}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              disabled={!onSubscriptionRecordsImport || importingMembers}
              className="inline-flex items-center gap-1.5 rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm text-[var(--color-text-muted)] hover:bg-slate-50 disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" />
              {importingMembers ? "导入预览中…" : "导入订阅清单"}
            </button>
            <button
              type="button"
              onClick={exportMembers}
              disabled={!onSubscriptionRecordsExport}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-primary)] px-3 py-2 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)] dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]"
            >
              <Download className="h-4 w-4" />
              导出订阅清单
            </button>
          </div>
        </header>
        {notice ? (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm ${
              notice.kind === "error"
                ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                : notice.kind === "warning"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  : "border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
            }`}
          >
            <span className="whitespace-pre-wrap">{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(undefined)}
              aria-label="关闭导入提示"
              className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}
        <GoogleSheetsSyncCard
          onSubscriptionRecordsImport={onSubscriptionRecordsImport}
          onShowImportPreview={showImportPreview}
        />
        <section
          aria-label="月度限流开关"
          className="rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-subtle)] p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-[var(--color-primary)]" />
                <h3 className="text-sm font-semibold text-[var(--color-heading)]">
                  月度限流开关
                </h3>
                {MONTHLY_QUOTA_GROUP_OPTIONS.slice(1).map((option) => (
                  <span
                    key={option.value}
                    className="rounded-full bg-[var(--color-primary-muted)] px-2 py-0.5 text-xs font-medium text-[var(--color-primary)]"
                  >
                    {option.label}
                  </span>
                ))}
              </div>
              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                为用户选择月度额度档位；额度耗尽后暂停同步配置，不删除用户。
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-[var(--color-text-muted)]">
              <span>
                Free{" "}
                {
                  data.filter(
                    (user) =>
                      monthlyQuotaGroupOf(user) ===
                      MONTHLY_FREE_QUOTA_LIMIT_GROUP,
                  ).length
                }
              </span>
              <span>
                Plus{" "}
                {
                  data.filter(
                    (user) =>
                      monthlyQuotaGroupOf(user) ===
                      MONTHLY_PLUS_QUOTA_LIMIT_GROUP,
                  ).length
                }
              </span>
              <span>
                内测{" "}
                {
                  data.filter(
                    (user) =>
                      monthlyQuotaGroupOf(user) ===
                      MONTHLY_UNLIMITED_BETA_GROUP,
                  ).length
                }
              </span>
            </div>
          </div>
          <label className="relative mt-3 block sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={quotaQuery}
              onChange={(event) => setQuotaQuery(event.target.value)}
              placeholder="搜索月度额度用户"
              className="w-full rounded-md border border-[color:var(--color-surface-border)] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-dashed border-[color:var(--color-surface-border)] bg-white px-3 py-2 text-xs">
            <label className="inline-flex items-center gap-2 text-[var(--color-text-muted)]">
              <input
                type="checkbox"
                checked={allQuotaUsersSelected}
                onChange={(event) => toggleAllQuotaUsers(event.target.checked)}
                disabled={!canEditRoles || quotaLimitUsers.length === 0}
                aria-label="全选月度限流用户"
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              全选当前列表
            </label>
            <span className="text-[var(--color-text-muted)]">
              已选 {selectedQuotaUserIds.size} 人
            </span>
            <select
              value={batchQuotaGroup}
              onChange={(event) =>
                setBatchQuotaGroup(event.target.value as MonthlyQuotaGroup)
              }
              disabled={
                !canEditRoles ||
                !onPlanGroupPreview ||
                selectedQuotaUserIds.size === 0
              }
              aria-label="批量修改月度限流分组"
              className="ml-auto rounded border border-[color:var(--color-surface-border)] bg-white px-2 py-1.5 text-xs disabled:opacity-50"
            >
              <option value="" disabled>
                选择套餐
              </option>
              {MONTHLY_QUOTA_GROUP_OPTIONS.slice(1).map((option) => (
                <option key={option.value || "none"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={stageBatchPlanGroupChange}
              disabled={
                !canEditRoles ||
                !onPlanGroupPreview ||
                !onPlanGroupApply ||
                selectedQuotaUserIds.size === 0 ||
                !batchQuotaGroup
              }
              className="rounded-md bg-[var(--color-primary)] px-3 py-1.5 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[var(--color-action)]"
            >
              预览并批量修改套餐
            </button>
          </div>
          <div className="mt-3 grid max-h-44 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {quotaLimitUsers.map((user) => {
              const selectedGroup = monthlyQuotaGroupOf(user);
              const disabled =
                !canEditRoles ||
                pending.has(user.id) ||
                !onPlanGroupPreview ||
                !onPlanGroupApply;
              return (
                <div
                  key={user.id}
                  className={`flex items-center justify-between gap-2 rounded-md border border-[color:var(--color-surface-border)] bg-white px-3 py-2 text-xs ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                >
                  <label className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedQuotaUserIds.has(user.id)}
                      onChange={(event) =>
                        toggleQuotaUserSelection(user.id, event.target.checked)
                      }
                      disabled={!canEditRoles || pending.has(user.id)}
                      aria-label={`选择月度限流用户 ${nameOf(user)}`}
                      className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                    />
                    <span className="min-w-0 truncate text-[var(--color-text)]">
                      {nameOf(user)}
                      {user.temporaryUnlimited ? " · 临时不限量" : ""}
                    </span>
                  </label>
                  <select
                    value={selectedGroup}
                    disabled={disabled}
                    onChange={(event) =>
                      requestMonthlyQuotaChange(
                        user,
                        event.target.value as MonthlyQuotaGroup,
                      )
                    }
                    aria-label={`月度限流分组 ${nameOf(user)}`}
                    className="max-w-[150px] rounded border border-[color:var(--color-surface-border)] bg-white px-2 py-1 text-xs"
                  >
                    {MONTHLY_QUOTA_GROUP_OPTIONS.map((option) => (
                      <option
                        key={option.value || "none"}
                        value={option.value}
                        disabled={!option.value}
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
          {!isLoading && quotaLimitUsers.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              没有匹配的用户。
            </p>
          ) : null}
        </section>
        <div className="grid min-h-[620px] grid-cols-1 divide-y divide-[color:var(--color-surface-border)] lg:grid-cols-[220px_minmax(0,1fr)_290px] lg:divide-x lg:divide-y-0">
          <aside className="py-3 lg:pr-4">
            <div className="mb-3 flex items-center justify-between px-2">
              <span className="text-sm font-semibold text-[var(--color-heading)]">
                用户分组
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSegmentFilter((prev) => !prev)}
                  aria-expanded={showSegmentFilter}
                  className="text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
                >
                  显示设置{hiddenSegmentIds.size > 0 ? ` (${hiddenSegmentIds.size}隐藏)` : ""}
                </button>
                <button
                  type="button"
                  className="text-xs font-medium text-[var(--color-primary)]"
                >
                  福利与特权
                </button>
              </div>
            </div>
            {showSegmentFilter ? (
              <div
                aria-label="分组显示设置"
                className="mb-3 space-y-1.5 rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)] p-2.5 text-xs"
              >
                <div className="flex items-center justify-between pb-1 text-[11px] text-[var(--color-text-muted)]">
                  <span>取消勾选即可隐藏分组</span>
                  {hiddenSegmentIds.size > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setHiddenSegmentIds(new Set());
                        try {
                          window.localStorage.removeItem(
                            "xworkmate.userGroupManagement.hiddenSegments",
                          );
                        } catch {
                          // ignore
                        }
                      }}
                      className="font-medium text-[var(--color-primary)] hover:underline"
                    >
                      全部显示
                    </button>
                  ) : null}
                </div>
                {SEGMENTS.map((item) => (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-white/60"
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenSegmentIds.has(item.id)}
                      onChange={() => toggleSegmentVisibility(item.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300"
                    />
                    <span className="text-[var(--color-heading)]">{item.label}</span>
                  </label>
                ))}
              </div>
            ) : null}
            <nav aria-label="用户组标签" className="space-y-1">
              <button
                type="button"
                onClick={() => setSegmentId("all")}
                aria-pressed={segmentId === "all"}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition ${segmentId === "all" ? "bg-[color:color-mix(in_srgb,var(--color-primary)_10%,white)] font-semibold text-[var(--color-primary)]" : "text-[var(--color-heading)] hover:bg-[var(--color-surface-muted)]"}`}
              >
                <span>全部用户</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                  {data.length}
                </span>
              </button>
              {visibleSegments.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSegmentId(item.id)}
                  className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-sm transition ${item.parent ? "ml-4 w-[calc(100%-1rem)]" : "w-full"} ${item.id === segmentId ? "bg-[color:color-mix(in_srgb,var(--color-primary)_10%,white)] font-semibold text-[var(--color-primary)]" : "text-[var(--color-text-muted)] hover:bg-slate-50"}`}
                >
                  <span>{item.label}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                    {data.filter((user) => hasSegment(user, item)).length}
                  </span>
                </button>
              ))}
            </nav>
          </aside>
          <main className="min-w-0 py-4 lg:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-[var(--color-heading)]">
                  {segment.label}
                </h3>
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                  {segment.description} · {members.length} 名成员
                </p>
              </div>
              <button
                type="button"
                disabled={!canEditRoles || !selectedUser}
                onClick={() => changeGroup(segment)}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--color-primary)] px-3 py-2 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]"
              >
                <UsersRound className="h-4 w-4" />
                手动调整分组
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <label className="relative block flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索用户（邮箱 / 名称 / UID）"
                  className="w-full rounded-md border border-[color:var(--color-surface-border)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--color-primary)]"
                />
              </label>
              <label className="relative">
                <select
                  value={source}
                  onChange={(event) =>
                    setSource(event.target.value as typeof source)
                  }
                  className="appearance-none rounded-md border border-[color:var(--color-surface-border)] bg-white px-3 py-2 pr-8 text-sm text-[var(--color-text-muted)]"
                >
                  <option value="all">全部加入方式</option>
                  <option value="automatic">账单同步</option>
                  <option value="manual">手动覆盖</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-2.5 h-4 w-4 text-slate-400" />
              </label>
            </div>
            <div className="mt-4 overflow-x-auto rounded-md border border-[color:var(--color-surface-border)]">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-[var(--color-text-muted)]">
                  <tr>
                    <th className="px-3 py-3 font-medium">用户</th>
                    <th className="px-3 py-3 font-medium">当前分组</th>
                    <th className="px-3 py-3 font-medium">加入方式</th>
                    <th className="px-3 py-3 font-medium">订阅有效期</th>
                    <th className="px-3 py-3 font-medium">福利与特权</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--color-surface-border)]">
                  {isLoading
                    ? Array.from({ length: 6 }).map((_, index) => (
                        <tr key={index} className="animate-pulse">
                          <td colSpan={5} className="px-3 py-5">
                            <span className="block h-3 rounded bg-slate-100" />
                          </td>
                        </tr>
                      ))
                    : visibleUsers.map((user) => {
                        const isManual = (user.groups ?? []).some((group) =>
                          group.startsWith("segment:"),
                        );
                        return (
                          <tr
                            key={user.id}
                            onClick={() => setSelectedUserId(user.id)}
                            className={`cursor-pointer transition ${selectedUser?.id === user.id ? "bg-[color:color-mix(in_srgb,var(--color-primary)_7%,white)]" : "hover:bg-slate-50"}`}
                          >
                            <td className="px-3 py-3">
                              <p className="font-medium text-[var(--color-heading)]">
                                {nameOf(user)}
                              </p>
                              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                                {user.email}
                              </p>
                            </td>
                            <td className="px-3 py-3 text-[var(--color-primary)]">
                              {primarySegment(user).label}
                            </td>
                            <td className="px-3 py-3">
                              {user.subscriptionProvider ? (
                                <span
                                  className={`rounded-full px-2 py-1 text-xs ${
                                    user.subscriptionProvider === "apple"
                                      ? user.subscriptionEnvironment === "Sandbox"
                                        ? "bg-amber-50 text-amber-700"
                                        : "bg-sky-50 text-sky-700"
                                      : user.subscriptionProvider === "google_play" ||
                                          user.subscriptionProvider === "google"
                                        ? "bg-indigo-50 text-indigo-700"
                                        : isManual
                                          ? "bg-purple-50 text-purple-700"
                                          : "bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  {user.subscriptionProvider === "apple"
                                    ? user.subscriptionEnvironment === "Sandbox"
                                      ? "Apple Sandbox"
                                      : "Apple App Store"
                                    : user.subscriptionProvider === "google_play" ||
                                        user.subscriptionProvider === "google"
                                      ? "Google Play"
                                      : "Stripe"}
                                </span>
                              ) : (
                                <span
                                  className={`rounded-full px-2 py-1 text-xs ${isManual ? "bg-purple-50 text-purple-700" : "bg-emerald-50 text-emerald-700"}`}
                                >
                                  {isManual ? "手动覆盖" : "账单同步"}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">
                              {user.subscriptionActive &&
                              user.subscriptionExpiresAt ? (
                                <>
                                  {formatDate(user.subscriptionStartsAt)} —{" "}
                                  {formatDate(user.subscriptionExpiresAt)}
                                  {user.subscriptionPlanId ? (
                                    <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-slate-600">
                                      {user.subscriptionPlanId}
                                    </span>
                                  ) : null}
                                </>
                              ) : user.subscriptionValidFrom ||
                                user.subscriptionValidUntil ? (
                                <>
                                  {formatDate(user.subscriptionValidFrom)} —{" "}
                                  {formatDate(user.subscriptionValidUntil)}
                                  {!user.subscriptionActive &&
                                  user.subscriptionValidUntil &&
                                  user.subscriptionValidUntil.slice(0, 10) <
                                    new Date().toISOString().slice(0, 10) ? (
                                    <span className="ml-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-amber-700">
                                      已降级 Free
                                    </span>
                                  ) : null}
                                </>
                              ) : (
                                "未配置"
                              )}
                            </td>
                            <td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">
                              {isManual ? "高级版套餐" : "标准版套餐"}
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
              {!isLoading && visibleUsers.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-[var(--color-text-muted)]">
                  该分组暂无匹配的成员
                </p>
              ) : null}
            </div>
          </main>
          <aside className="py-4 lg:pl-5">
            <h3 className="text-base font-semibold text-[var(--color-heading)]">
              编辑成员
            </h3>
            {selectedUser ? (
              <div className="mt-4 space-y-5">
                <div className="border-b border-[color:var(--color-surface-border)] pb-4">
                  <p className="font-medium text-[var(--color-heading)]">
                    {selectedUser.email}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    UID · {selectedUser.id}
                  </p>
                </div>
                <section>
                  <p className="text-sm font-medium text-[var(--color-heading)]">
                    当前分组
                  </p>
                  <label className="relative mt-2 block">
                    <select
                      value={primarySegment(selectedUser).id}
                      onChange={(event) => {
                        const target = SEGMENTS.find(
                          (item) => item.id === event.target.value,
                        );
                        if (target) changeGroup(target);
                      }}
                      disabled={!canEditRoles || pending.has(selectedUser.id)}
                      className="w-full appearance-none rounded-md border border-[color:var(--color-surface-border)] bg-white px-3 py-2 pr-8 text-sm outline-none disabled:opacity-50"
                    >
                      {SEGMENTS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-2.5 h-4 w-4 text-slate-400" />
                  </label>
                  {(selectedUser.groups ?? []).includes(
                    SUBSCRIPTION_UNLIMITED_OVERRIDE_GROUP,
                  ) ? (
                    <button
                      type="button"
                      disabled={
                        !canEditRoles ||
                        !onPlanGroupPreview ||
                        !onPlanGroupApply
                      }
                      className="mt-2 text-sm text-blue-700 disabled:opacity-50"
                      onClick={() =>
                        setPlanGroupDialog({
                          scope: "single",
                          updates: [
                            {
                              userId: selectedUser.id,
                              groups: (selectedUser.groups ?? []).filter(
                                (group) =>
                                  group !==
                                  SUBSCRIPTION_UNLIMITED_OVERRIDE_GROUP,
                              ),
                            },
                          ],
                          reason: "撤销临时不限量，恢复原配额执行",
                          validFrom: "",
                          validUntil: "",
                        })
                      }
                    >
                      撤销临时不限量（恢复原配额）
                    </button>
                  ) : null}
                </section>
                <section className="rounded-md border border-[color:var(--color-surface-border)] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[var(--color-heading)]">
                        手动覆盖
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                        手动指定分组与有效期，覆盖自动规则。
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={override}
                      onChange={(event) => setOverride(event.target.checked)}
                      aria-label="启用手动覆盖"
                      className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
                    />
                  </div>
                </section>
                <section>
                  <div className="flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4 text-[var(--color-primary)]" />
                    <p className="text-sm font-medium text-[var(--color-heading)]">
                      订阅有效期
                    </p>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="text-xs text-[var(--color-text-muted)]">
                      开始日期
                      <input
                        type="date"
                        value={validFrom}
                        onChange={(event) => setValidFrom(event.target.value)}
                        disabled={!override}
                        className="mt-1 w-full rounded-md border border-[color:var(--color-surface-border)] px-2 py-2 text-sm disabled:bg-slate-50"
                      />
                    </label>
                    <label className="text-xs text-[var(--color-text-muted)]">
                      结束日期
                      <input
                        type="date"
                        value={validUntil}
                        min={validFrom}
                        onChange={(event) => setValidUntil(event.target.value)}
                        disabled={!override}
                        className="mt-1 w-full rounded-md border border-[color:var(--color-surface-border)] px-2 py-2 text-sm disabled:bg-slate-50"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={stageSubscriptionValidityChange}
                    disabled={
                      !override ||
                      !canEditRoles ||
                      !onPlanGroupPreview ||
                      !onPlanGroupApply ||
                      pending.has(selectedUser.id) ||
                      Boolean(validFrom && validUntil && validUntil < validFrom)
                    }
                    className="mt-3 rounded-md bg-[var(--color-primary)] px-3 py-2 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[var(--color-action)]"
                  >
                    保存有效期
                  </button>
                  <p className="mt-2 text-xs leading-5 text-[var(--color-text-muted)]">
                    结束日期按当天有效；次日自动进入暂停流量模式，停止后续节点流量同步。
                  </p>
                </section>
                <section>
                  <p className="text-sm font-medium text-[var(--color-heading)]">
                    福利与特权
                  </p>
                  <select
                    value={benefit}
                    onChange={(event) => setBenefit(event.target.value)}
                    className="mt-2 w-full rounded-md border border-[color:var(--color-surface-border)] bg-white px-3 py-2 text-sm"
                  >
                    <option>高级版套餐</option>
                    <option>标准版套餐</option>
                    <option>内部员工套餐</option>
                  </select>
                  <button
                    type="button"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    查看权益详情
                  </button>
                </section>
                <section className="border-t border-[color:var(--color-surface-border)] pt-4">
                  <p className="text-sm font-medium text-[var(--color-heading)]">
                    成员来源
                  </p>
                  <div className="mt-3">
                    <Donut automatic={automatic} manual={manual} />
                  </div>
                </section>
              </div>
            ) : (
              <p className="mt-6 text-sm text-[var(--color-text-muted)]">
                从成员列表选择一项以查看详情。
              </p>
            )}
          </aside>
        </div>
        {canCreateCustomUser ? (
          <details className="rounded-md border border-[color:var(--color-surface-border)] p-4">
            <summary className="cursor-pointer text-sm font-medium text-[var(--color-heading)]">
              管理员：创建自定义 UUID 用户
            </summary>
            <form
              onSubmit={createUser}
              className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3"
            >
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="邮箱"
                className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm"
              />
              <input
                value={uuid}
                onChange={(event) => setUuid(event.target.value)}
                placeholder="自定义 UUID"
                className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm"
              />
              <input
                value={groups}
                onChange={(event) => setGroups(event.target.value)}
                placeholder="分组，用逗号分隔"
                className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={creating}
                className="w-fit rounded-md bg-[var(--color-primary)] px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-[var(--color-action)]"
              >
                {creating ? "创建中…" : "创建用户"}
              </button>
              {createError ? (
                <p className="text-sm text-red-600">{createError}</p>
              ) : null}
            </form>
          </details>
        ) : null}
      </div>
      {planGroupDialog ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !planGroupDialog.busy) {
              setPlanGroupDialog(undefined);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-group-dialog-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="plan-group-dialog-title"
                  className="text-lg font-semibold text-[var(--color-heading)]"
                >
                  {planGroupDialog.importedCSV
                    ? "导入订阅预览"
                    : planGroupDialog.scope === "single"
                      ? planGroupDialog.updates[0].planId
                        ? "修改用户套餐"
                        : "调整订阅有效期"
                      : "批量修改套餐"}
                </h3>
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                  {planGroupDialog.updates.length} 名用户 ·{" "}
                  {planGroupDialog.importedCSV
                    ? "按邮箱更新订阅记录和套餐"
                    : planGroupDialog.updates[0].planId
                      ? PLAN_LABEL_BY_ID[planGroupDialog.updates[0].planId]
                      : "仅更新有效期，套餐和额度保持不变"}
                  。预览确认后才会应用
                  {planGroupDialog.updates[0].planId
                    ? "；本期已用流量保留，不会因重复切换重置。"
                    : "。"}
                </p>
              </div>
              {!!planGroupDialog.preview?.skipped?.length && (
                <p role="status" className="text-sm text-amber-700">
                  已跳过不存在的邮箱：
                  {planGroupDialog.preview.skipped
                    .map((row) => `第 ${row.row} 行 ${row.email}`)
                    .join("；")}
                </p>
              )}
              <button
                type="button"
                onClick={() => setPlanGroupDialog(undefined)}
                disabled={planGroupDialog.busy}
                className="rounded-lg p-2 text-[var(--color-text-subtle)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
                aria-label="关闭套餐预览"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {!planGroupDialog.importedCSV ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="text-xs text-[var(--color-text-muted)] sm:col-span-3">
                  变更理由（必填）
                  <textarea
                    value={planGroupDialog.reason}
                    onChange={(event) =>
                      setPlanGroupDialog((current) =>
                        current
                          ? {
                              ...current,
                              reason: event.target.value,
                              preview: undefined,
                              error: undefined,
                            }
                          : current,
                      )
                    }
                    maxLength={500}
                    rows={2}
                    disabled={planGroupDialog.busy}
                    className="mt-1 w-full resize-y rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm text-[var(--color-text)]"
                    placeholder="例如：客服工单 #1234"
                  />
                </label>
                <label className="text-xs text-[var(--color-text-muted)]">
                  有效期开始（可选）
                  <input
                    type="date"
                    value={planGroupDialog.validFrom}
                    onChange={(event) =>
                      setPlanGroupDialog((current) =>
                        current
                          ? {
                              ...current,
                              validFrom: event.target.value,
                              preview: undefined,
                              error: undefined,
                            }
                          : current,
                      )
                    }
                    disabled={planGroupDialog.busy}
                    className="mt-1 w-full rounded-md border border-[color:var(--color-surface-border)] px-2 py-2 text-sm"
                  />
                </label>
                <label className="text-xs text-[var(--color-text-muted)]">
                  有效期结束（可选）
                  <input
                    type="date"
                    value={planGroupDialog.validUntil}
                    min={planGroupDialog.validFrom || undefined}
                    onChange={(event) =>
                      setPlanGroupDialog((current) =>
                        current
                          ? {
                              ...current,
                              validUntil: event.target.value,
                              preview: undefined,
                              error: undefined,
                            }
                          : current,
                      )
                    }
                    disabled={planGroupDialog.busy}
                    className="mt-1 w-full rounded-md border border-[color:var(--color-surface-border)] px-2 py-2 text-sm"
                  />
                </label>
                <p className="self-end text-xs text-[var(--color-text-muted)]">
                  留空表示不修改对应日期。
                </p>
              </div>
            ) : null}
            {planGroupDialog.error ? (
              <p
                role="alert"
                className="mt-3 text-sm text-[var(--color-danger)]"
              >
                {planGroupDialog.error}
              </p>
            ) : null}
            {planGroupDialog.preview ? (
              <div className="mt-4 rounded-md border border-[color:var(--color-surface-border)]">
                <div className="border-b border-[color:var(--color-surface-border)] px-3 py-2 text-sm font-medium">
                  变更预览 · 到期时间{" "}
                  {new Date(
                    planGroupDialog.preview.expiresAt,
                  ).toLocaleTimeString("zh-CN")}
                </div>
                <ul className="divide-y divide-[color:var(--color-surface-border)]">
                  {planGroupDialog.preview.changes.map((change) => {
                    const user = data.find((item) => item.id === change.userId);
                    const update = planGroupDialog.updates.find(
                      (item) => item.userId === change.userId,
                    );
                    const isPlanChange = Boolean(update?.planId);
                    return (
                      <li
                        key={change.userId}
                        className="space-y-1 px-3 py-3 text-sm"
                      >
                        <p className="font-medium text-[var(--color-heading)]">
                          {user ? nameOf(user) : change.userId} ·{" "}
                          {isPlanChange
                            ? (PLAN_LABEL_BY_ID[
                                change.planId as NonNullable<
                                  AdminPlanGroupUpdate["planId"]
                                >
                              ] ?? change.planId)
                            : "有效期更新"}
                        </p>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          有效期：
                          {planGroupDialog.importedCSV
                            ? `${change.after?.validFrom || "未配置"} — ${change.after?.validUntil || "未配置"}`
                            : `${planGroupDialog.validFrom || "开始日期不变"} — ${planGroupDialog.validUntil || "结束日期不变"}`}
                        </p>
                        {change.before?.subscriptionRecord ? (
                          <p className="text-xs text-[var(--color-text-muted)]">
                            原记录：
                            {change.before.subscriptionRecord.planCode ||
                              "历史套餐未标记"}{" "}
                            ·{" "}
                            {change.before.subscriptionRecord
                              .subscriptionType || "未配置周期"}{" "}
                            · 月配额{" "}
                            {formatQuotaBytes(
                              change.before.subscriptionRecord
                                .monthlyQuotaBytes,
                            )}{" "}
                            · 费用 ¥
                            {(
                              change.before.subscriptionRecord.feeMinor / 100
                            ).toFixed(2)}{" "}
                            ·{" "}
                            {change.before.subscriptionRecord.paymentStatus ||
                              "未配置付费状态"}
                          </p>
                        ) : null}
                        {change.after?.subscriptionRecord ? (
                          <p className="text-xs text-[var(--color-text-muted)]">
                            来源套餐：
                            {change.after.subscriptionRecord.planCode ??
                              "未配置"}{" "}
                            · 周期：
                            {change.after.subscriptionRecord.subscriptionType ||
                              "未配置"}{" "}
                            · 月配额{" "}
                            {formatQuotaBytes(
                              change.after.subscriptionRecord.monthlyQuotaBytes,
                            )}{" "}
                            · 费用 ¥
                            {(
                              change.after.subscriptionRecord.feeMinor / 100
                            ).toFixed(2)}{" "}
                            ·{" "}
                            {change.after.subscriptionRecord.paymentStatus ||
                              "未配置"}
                          </p>
                        ) : null}
                        {change.after?.subscriptionRecord?.planCode ===
                        "CUSTOM" ? (
                          <p className="text-xs text-[var(--color-text-muted)]">
                            保留既有节点授权、访问范围与计费倍率。
                          </p>
                        ) : null}
                        {isPlanChange ? (
                          <>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              本期已用保留{" "}
                              {formatQuotaBytes(change.usedBytesPreserved)} ·
                              新剩余额度{" "}
                              {formatQuotaBytes(change.remainingIncludedQuota)}
                            </p>
                            <p
                              className={
                                change.configurationSyncWillPause
                                  ? "text-xs font-medium text-amber-700"
                                  : "text-xs text-emerald-700"
                              }
                            >
                              {change.configurationSyncWillPause
                                ? "变更后额度已耗尽：配置同步将立即暂停"
                                : "变更后不会因额度耗尽暂停配置同步"}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-[var(--color-text-muted)]">
                            套餐、剩余额度和配置同步状态保持不变
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlanGroupDialog(undefined)}
                disabled={planGroupDialog.busy}
                className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm text-[var(--color-text-muted)] disabled:opacity-50"
              >
                取消
              </button>
              {!planGroupDialog.preview ? (
                <button
                  type="button"
                  onClick={() => void previewPlanGroupChange()}
                  disabled={
                    planGroupDialog.busy || !planGroupDialog.reason.trim()
                  }
                  className="rounded-md bg-[var(--color-primary)] px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-[var(--color-action)]"
                >
                  {planGroupDialog.busy ? "生成预览中…" : "生成预览"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void confirmPlanGroupChange()}
                  disabled={planGroupDialog.busy}
                  className="rounded-md bg-[var(--color-primary)] px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-[var(--color-action)]"
                >
                  {planGroupDialog.busy ? "应用中…" : "确认并应用"}
                </button>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </Card>
  );
}
export default UserGroupManagement;
