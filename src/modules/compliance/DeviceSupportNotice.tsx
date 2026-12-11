"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { useLanguage } from "@/i18n/LanguageProvider";
import { DEVICE_SUPPORT_NOTICE } from "./deviceSupport";
import type { SupportedLang } from "./links";

export type DeviceSupportNoticeProps = {
  lang?: SupportedLang;
  className?: string;
};

export default function DeviceSupportNotice({ lang, className = "" }: DeviceSupportNoticeProps) {
  const { language } = useLanguage();
  const resolvedLang: SupportedLang = lang ?? (language === "zh" ? "zh" : "en");
  const copy = DEVICE_SUPPORT_NOTICE[resolvedLang];

  return (
    <aside
      role="note"
      aria-label={copy.title}
      className={`rounded-2xl border border-surface-border bg-surface p-5 text-sm shadow-sm ${className}`.trim()}
    >
      <h2 className="mb-3 text-base font-semibold text-heading">{copy.title}</h2>
      <ul className="space-y-2 text-text-muted">
        <li className="flex items-start gap-2.5 leading-6">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
          <span>{copy.supported}</span>
        </li>
        <li className="flex items-start gap-2.5 leading-6">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <span className="font-medium text-heading">{copy.unsupported}</span>
        </li>
      </ul>
    </aside>
  );
}
