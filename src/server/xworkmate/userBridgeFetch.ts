/**
 * Forward a request to the user's Bridge target. Network/DNS/TLS failures
 * become a structured 502 and never include credentials or the raw URL.
 */
export async function fetchUserBridge(
  url: string,
  init: RequestInit,
): Promise<Response> {
  try {
    const response = await fetch(url, init);
    const body = await response.text();
    return new Response(body, {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("content-type") ?? "application/json",
      },
    });
  } catch {
    let host = "";
    try {
      host = new URL(url).host;
    } catch {
      host = "";
    }
    return Response.json(
      {
        error: {
          code: "bridge_unreachable",
          message: host
            ? `The Bridge host ${host} is unreachable.`
            : "The Bridge server is unreachable.",
        },
      },
      { status: 502 },
    );
  }
}
