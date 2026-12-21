import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  buildAgentDiscoveryLinkHeader,
  buildPublicMarkdownDocument,
  estimateMarkdownTokens,
  getRequestHostProfile,
  getRequestOrigin,
  normalizeAgentMarkdownPath,
} from "@/lib/agentReadiness";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const rawPath =
    request.nextUrl.searchParams.get("path") ??
    request.headers.get("x-agent-markdown-path");
  const pathname = normalizeAgentMarkdownPath(rawPath);
  const origin = getRequestOrigin(request);
  const profile = getRequestHostProfile(request);
  const markdown = buildPublicMarkdownDocument(origin, profile, pathname);

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept, Host",
      "x-markdown-tokens": String(estimateMarkdownTokens(markdown)),
      "Content-Signal": "search=yes, ai-train=no, ai-input=yes",
      Link: buildAgentDiscoveryLinkHeader(origin),
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}

export async function HEAD(request: NextRequest): Promise<NextResponse> {
  const response = await GET(request);
  return new NextResponse(null, {
    status: response.status,
    headers: response.headers,
  });
}
