import { NextResponse } from "next/server";
import { AuthenticationRequiredError, getCurrentUser, PermissionDeniedError } from "@/lib/authorization";
import { withTransaction } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ requestId: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const actor = await getCurrentUser(["admin", "staff"]);
    const { requestId } = await context.params;
    const body: unknown = await request.json();
    const priority = body && typeof body === "object" ? (body as Record<string, unknown>).priority : null;
    if (priority !== "normal" && priority !== "urgent") return NextResponse.json({ error: "Öncelik seç." }, { status: 400 });
    const updated = await withTransaction(async (client) => {
      const result = await client.query(
        `UPDATE repair_requests SET priority = $1, updated_at = now() WHERE id = $2 AND status NOT IN ('completed', 'cancelled')`,
        [priority, requestId],
      );
      if (!result.rowCount) return false;
      await client.query(`INSERT INTO repair_events (request_id, actor_id, event_type, details) VALUES ($1, $2, 'priority_changed', $3::jsonb)`, [requestId, actor.id, JSON.stringify({ priority })]);
      return true;
    });
    if (!updated) return NextResponse.json({ error: "Açık bir talep bulunamadı." }, { status: 409 });
    return NextResponse.json({ priority });
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
    if (error instanceof PermissionDeniedError) return NextResponse.json({ error: "Bu işlem için yetkin yok." }, { status: 403 });
    return NextResponse.json({ error: "Öncelik değiştirilemedi." }, { status: 500 });
  }
}
