import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AppShellBypass } from "@lib/appShellBypass";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function AuthPagesLayout({ children }: { children: ReactNode }) {
  return (
    <AppShellBypass>
      <div className="flex min-h-screen flex-col bg-background">{children}</div>
    </AppShellBypass>
  );
}
