import { useEffect, useRef, useState } from "react";

import { ADMIN_API_BASE } from "../../lib/adminApi";
import QuickActionDialog from "./QuickActionDialog";

const reviewGroup = "segment:xconnect:review";

export default function ReviewActions({
  userId,
  groups = [],
  pending,
  onGroupsChange,
}: {
  userId: string;
  groups?: string[];
  pending: boolean;
  onGroupsChange?: (id: string, groups: string[]) => void;
}) {
  const enabled = groups.includes(reviewGroup);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (result === null) return;
    dialog.current?.showModal();
    const clear = () => setResult(null);
    window.addEventListener("pagehide", clear);
    const timer = window.setTimeout(clear, 60000);
    return () => {
      window.removeEventListener("pagehide", clear);
      window.clearTimeout(timer);
    };
  }, [result]);

  async function rotate(reason: string) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(
        `${ADMIN_API_BASE}/users/${encodeURIComponent(userId)}/rotate-review-password`,
        {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          redirect: "error",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ reason }),
        },
      );
      const password: unknown = response.ok
        ? (await response.json())?.password
        : null;
      setResult(
        typeof password === "string" && password.trim() ? password : "",
      );
    } catch {
      setResult("");
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  const style =
    "rounded-md border border-[color:var(--color-surface-border)] p-2.5 text-sm disabled:opacity-50";
  return (
    <>
      <button
        type="button"
        className={style}
        disabled={pending || busy}
        onClick={() => setConfirm(true)}
      >
        生成随机密码
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        className={style}
        disabled={!onGroupsChange || pending || busy}
        onClick={() =>
          onGroupsChange?.(
            userId,
            enabled
              ? groups.filter((group) => group !== reviewGroup)
              : [...groups, reviewGroup],
          )
        }
      >
        XConnect 审核组（{enabled ? "已开启" : "已关闭"}）
      </button>
      {confirm && (
        <QuickActionDialog
          email="review@svc.plus"
          title="生成随机密码"
          impact="原密码将立即失效。新密码只显示一次，请及时保存。"
          busy={busy}
          onCancel={() => {
            if (!busy) setConfirm(false);
          }}
          onConfirm={rotate}
        />
      )}
      {result !== null && (
        <dialog
          ref={dialog}
          aria-label="审核账号密码"
          onCancel={() => setResult(null)}
          className="m-auto max-w-md space-y-4 rounded-xl bg-[var(--color-surface)] p-5 text-[var(--color-text)]"
        >
          {result ? (
            <>
              <p>review@svc.plus 新密码仅显示一次，60 秒后自动关闭。</p>
              <code className="block select-all break-all" data-private="true">
                {result}
              </code>
            </>
          ) : (
            <p role="alert">未获取到新密码，请核实操作结果。</p>
          )}
          <button
            type="button"
            className={style}
            onClick={() => setResult(null)}
          >
            关闭
          </button>
        </dialog>
      )}
    </>
  );
}
