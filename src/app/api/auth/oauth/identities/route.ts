import { NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE_NAME } from "@lib/authGateway";
import { getAccountServiceApiBaseUrl } from "@server/serviceConfig";

const headers = { "Cache-Control": "no-store" };
const AVAILABLE_PROVIDERS = ["github", "google", "apple"];

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });
  }

  try {
    const upstream = await fetch(
      `${getAccountServiceApiBaseUrl()}/oauth/identities`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      },
    );
    if (upstream.status === 404) {
      // Backend not rolled out yet: degrade to "nothing linked".
      return NextResponse.json(
        { identities: [], availableProviders: AVAILABLE_PROVIDERS },
        { headers },
      );
    }
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status, headers });
  } catch {
    return NextResponse.json(
      { identities: [], availableProviders: AVAILABLE_PROVIDERS },
      { headers },
    );
  }
}
