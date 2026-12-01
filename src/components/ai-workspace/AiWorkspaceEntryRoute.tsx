"use client";

import type { ReactNode } from "react";

import { XWorkmateWorkspaceRoute } from "@/components/xworkmate/XWorkmateWorkspaceRoute";

/**
 * The signed-in workspace entry renders the XWorkmate editor.
 * Unauthenticated visitors are redirected to login by middleware.
 */
export function AiWorkspaceEntryRoute(): ReactNode {
  return <XWorkmateWorkspaceRoute />;
}
