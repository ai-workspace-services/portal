import { NextRequest } from "next/server";
import { startBrowserOAuth } from "@/server/account/browserOAuth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  return startBrowserOAuth(request, provider);
}
