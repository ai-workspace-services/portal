"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

import { useLanguage } from "@i18n/LanguageProvider";

type XConnectReturnNoticeModalProps = {
  open: boolean;
  onDismiss: () => void;
  actionLabel?: string;
};

export function XConnectReturnNoticeModal({
  open,
  onDismiss,
  actionLabel,
}: XConnectReturnNoticeModalProps) {
  const { language } = useLanguage();

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onDismiss();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onDismiss]);

  if (!open) {
    return null;
  }

  const title = language === "zh" ? "返回 XConnect" : "Return to XConnect";
  const description =
    language === "zh"
      ? "请返回 XConnect 应用并登录。"
      : "Go back to the XConnect app and sign in.";
  const buttonText =
    actionLabel ?? (language === "zh" ? "知道了" : "Got it");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="xconnect-return-notice-title"
        aria-describedby="xconnect-return-notice-desc"
        className="relative w-full max-w-md space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label={language === "zh" ? "关闭" : "Close"}
          className="absolute right-4 top-4 rounded-lg p-1 text-text-subtle transition hover:bg-surface-muted hover:text-text"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="space-y-2 pr-6">
          <h2
            id="xconnect-return-notice-title"
            className="text-2xl font-semibold text-text"
          >
            {title}
          </h2>
          <p
            id="xconnect-return-notice-desc"
            className="text-sm text-text-subtle"
          >
            {description}
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
          >
            {buttonText}
          </button>
        </div>
      </div>
    </div>
  );
}
