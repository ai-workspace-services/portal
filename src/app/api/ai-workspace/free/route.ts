// Guest trial is retired. This path stays as an authenticated alias of the
// former trial handler so leftover clients cannot run unauthenticated tasks.
export { GET, POST } from "../trial/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
