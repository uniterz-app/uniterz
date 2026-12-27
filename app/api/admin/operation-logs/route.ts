import { requireAdminUid } from "@/lib/admin/requireAdminUid";
import { readOperationLogs } from "@/lib/admin/readOperationLogs";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

function reply(body: unknown, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(req: Request) {
  try {
    await requireAdminUid(req);
    const page = await readOperationLogs(getAdminDb(), new URL(req.url).searchParams.get("cursor"));
    return page ? reply(page, 200) : reply({ error: "invalid_cursor" }, 400);
  } catch (error) {
    const status = (error as { status?: number } | null)?.status;
    if (status === 401 || status === 403) return reply({ error: "unauthorized" }, status);
    return reply({ error: "unavailable" }, 500);
  }
}
