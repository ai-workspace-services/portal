"use client";

import { Suspense } from "react";

import { ConsoleWorkspaceTopBar } from "@/components/ai-workspace/shell/ConsoleWorkspaceTopBar";
import { AiWorkspaceShell } from "@/components/ai-workspace/shell/AiWorkspaceShell";
import { WorkspaceShellProvider } from "@/components/ai-workspace/shell/WorkspaceShellContext";

/**
 * Every /ai-workspace route shares the console top bar and one shell with one
 * sidebar. Pages render only their own panes inside it.
 */
export default function AiWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <WorkspaceShellProvider homeHref="/ai-workspace">
        <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#f4f5f7]">
          <ConsoleWorkspaceTopBar />
          <div className="min-h-0 flex-1">
            <AiWorkspaceShell>{children}</AiWorkspaceShell>
          </div>
        </div>
      </WorkspaceShellProvider>
    </Suspense>
  );
}
