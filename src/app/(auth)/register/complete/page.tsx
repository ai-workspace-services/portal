"use client";

import { useLanguage } from "@i18n/LanguageProvider";

export default function RegistrationCompletePage() {
  const { language } = useLanguage();
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-3 rounded-2xl border border-border bg-surface p-6">
        <h1 className="text-2xl font-semibold text-text">
          {language === "zh" ? "返回 XConnect" : "Return to XConnect"}
        </h1>
        <p className="text-sm text-text-subtle">
          {language === "zh"
            ? "请返回 XConnect 应用并登录。"
            : "Go back to the XConnect app and sign in."}
        </p>
      </div>
    </main>
  );
}
