"use client";

import { useCallback, useEffect, useState } from "react";

import { XConnectReturnNoticeModal } from "@components/auth/XConnectReturnNoticeModal";
import { useLanguage } from "@i18n/LanguageProvider";
import {
  hasSeenXConnectReturnNotice,
  markXConnectReturnNoticeShown,
  USER_CENTER_PATH,
} from "@/lib/xconnect-return-notice";

export default function RegistrationCompletePage() {
  const { language } = useLanguage();
  const [showNotice, setShowNotice] = useState(false);

  useEffect(() => {
    if (hasSeenXConnectReturnNotice()) {
      // Cross SSR boundary (auth -> console): must use full-page navigation.
      window.location.replace(USER_CENTER_PATH);
      return;
    }
    setShowNotice(true);
  }, []);

  const handleDismiss = useCallback(() => {
    markXConnectReturnNoticeShown();
    setShowNotice(false);
    // Cross SSR boundary (auth -> console): must use full-page navigation.
    window.location.replace(USER_CENTER_PATH);
  }, []);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      <p className="text-sm text-text-subtle">
        {language === "zh"
          ? "正在跳转到用户中心..."
          : "Redirecting to User Center..."}
      </p>
      <XConnectReturnNoticeModal
        open={showNotice}
        onDismiss={handleDismiss}
        actionLabel={language === "zh" ? "前往用户中心" : "Go to User Center"}
      />
    </main>
  );
}
