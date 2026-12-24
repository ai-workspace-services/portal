"use client";

import { useMemo, useState } from "react";

import {
  advancedVlessLabels,
  availableAdvancedVlessProfiles,
  type AdvancedVlessKind,
  type VlessNode,
} from "../lib/vless";

const STANDARD_PROFILE_LABEL = "XHTTP + TLS";

const profileImportNames: Record<AdvancedVlessKind, string> = {
  "raw-reality-vision": "低延迟",
  "xhttp-encryption-vision": "加密",
};

export function useVlessProfile(
  node: VlessNode | undefined,
  accountId: string | null | undefined,
  proxyUuid: string | null | undefined,
  enabled = true,
) {
  const profiles = useMemo(
    () => (enabled ? availableAdvancedVlessProfiles(node, proxyUuid) : []),
    [enabled, node, proxyUuid],
  );
  const [selection, setSelection] = useState<{
    scope: string;
    kind: AdvancedVlessKind;
  } | null>(null);
  const scope = JSON.stringify([accountId, proxyUuid, node?.address]);
  const selected =
    selection?.scope === scope
      ? profiles.find(({ kind }) => kind === selection.kind)
      : undefined;

  // A revoked option or a new account requires a fresh selection.
  if (selection && !selected) setSelection(null);

  return {
    profiles,
    selected,
    label: selected ? advancedVlessLabels[selected.kind] : STANDARD_PROFILE_LABEL,
    connectionUri: (standardUri: string | null | undefined) => {
      const uri = selected?.uri ?? standardUri;
      if (!uri || profiles.length === 0) return uri;
      const name = selected ? profileImportNames[selected.kind] : "通用";
      return uri.split("#", 1)[0] + "#" + `${node?.address}-${encodeURIComponent(name)}`;
    },
    select: (kind?: AdvancedVlessKind) => {
      setSelection(kind ? { scope, kind } : null);
    },
  };
}

export function VlessProfileOptions({
  profiles,
  selected,
  select,
  zh,
}: ReturnType<typeof useVlessProfile> & { zh: boolean }) {
  if (profiles.length === 0) return null;
  const options = [
    { kind: undefined, label: STANDARD_PROFILE_LABEL },
    ...profiles.map(({ kind }) => ({ kind, label: advancedVlessLabels[kind] })),
  ];

  return (
    <details className="min-w-0 max-w-full rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-xs">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium text-[var(--color-text)] sm:min-h-0">
        {zh ? "高级选型" : "Advanced options"} ·{" "}
        {selected ? advancedVlessLabels[selected.kind] : STANDARD_PROFILE_LABEL}
      </summary>
      <p className="mt-2 text-[var(--color-text-subtle)]">
        {zh
          ? "高级线路需要支持 REALITY 或 VLESS Encryption 的客户端。旧版 XConnect 请使用 XHTTP + TLS。"
          : "Advanced connections require a client that supports REALITY or VLESS Encryption. Use XHTTP + TLS with older XConnect versions."}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(({ kind, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={kind === selected?.kind}
            onClick={() => select(kind)}
            className="min-h-11 rounded-md px-3 py-1 font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-border)] aria-pressed:bg-[var(--color-primary-muted)] aria-pressed:text-[var(--color-primary)] sm:min-h-0"
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
