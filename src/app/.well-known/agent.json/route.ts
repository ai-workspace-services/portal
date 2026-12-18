import {
  createAgentCardGetResponse,
  createAgentCardHeadResponse,
} from "@/lib/agentDiscovery";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return createAgentCardGetResponse(request);
}

export async function HEAD(): Promise<Response> {
  return createAgentCardHeadResponse();
}
