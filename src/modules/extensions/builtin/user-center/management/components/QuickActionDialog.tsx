"use client";

import { useEffect, useId, useRef, useState } from "react";

export default function QuickActionDialog({
  email, title, impact, renew, busy, error, onCancel, onConfirm,
}: {
  email: string;
  title: string;
  impact: string;
  renew?: boolean;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (reason: string, days: number) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("0");
  const trimmed = reason.replace(/[\r\n\t]+/g, " ").trim();
  const reasonTooLong = new TextEncoder().encode(trimmed).length > 500;
  const badDays = renew && (!/^\d+$/.test(days) || !Number.isSafeInteger(Number(days)));
  const canSubmit = !busy && trimmed && !reasonTooLong && !badDays;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onCancel(); }}
      className="m-auto w-full max-w-md rounded-2xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] p-5 text-[var(--color-text)] shadow-xl"
    >
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) void onConfirm(trimmed, Number(days));
      }}>
        <h2 id={titleId} className="text-lg font-semibold">确认{title}</h2>
        <p className="break-all text-sm">{email}</p>
        <p className="text-sm text-[var(--color-text-muted)]">{impact}</p>
        {renew ? (
          <label className="block text-sm">
            凭证有效天数（0 为永久）
            <input type="number" min={0} value={days} required disabled={busy}
              onChange={(event) => setDays(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2" />
          </label>
        ) : null}
        <label className="block text-sm">
          操作原因（必填，写入审计日志）
          <input value={reason} required disabled={busy} aria-invalid={reasonTooLong}
            onChange={(event) => setReason(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2" />
        </label>
        {reasonTooLong ? <p role="alert" className="text-sm text-[var(--color-danger)]">原因最多 500 个 UTF-8 字节。</p> : null}
        {error ? <p role="alert" className="text-sm text-[var(--color-danger)]">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" autoFocus onClick={onCancel} disabled={busy}
            className="rounded-lg border border-[color:var(--color-surface-border)] px-4 py-2 text-sm disabled:opacity-50">取消</button>
          <button type="submit" disabled={!canSubmit}
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy ? "提交中…" : "确认提交"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
