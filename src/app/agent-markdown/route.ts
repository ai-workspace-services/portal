import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  buildAgentDiscoveryLinkHeader,
  buildPublicMarkdownDocument,
  estimateMarkdownTokens,
  getRequestHostProfile,
  getRequestOrigin,
  normalizeAgentMarkdownPath,
} from "../../lib/agentReadiness";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const pathname = normalizeAgentMarkdownPath(
    request.nextUrl.searchParams.get("path"),
  );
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
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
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
