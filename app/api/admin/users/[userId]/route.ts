import { NextResponse } from "next/server";
import { AuthenticationRequiredError, getCurrentUser, PermissionDeniedError } from "@/lib/authorization";
import { withTransaction } from "@/lib/db";

export const runtime = "nodejs";

type Context = { params: Promise<{ userId: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorResponse(error: unknown, fallback: string) {
  if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  if (error instanceof PermissionDeniedError) return NextResponse.json({ error: "Bu işlem yalnızca admin için açık." }, { status: 403 });
  return NextResponse.json({ error: fallback }, { status: 500 });
}

// Hesabı kapatır veya yeniden açar. Kapalı hesap giriş yapamaz, açık oturumu da düşer.
export async function PATCH(request: Request, context: Context) {
  try {
    const actor = await getCurrentUser(["admin"]);
    const { userId } = await context.params;
    const body: unknown = await request.json();
    const isActive = body && typeof body === "object" ? (body as Record<string, unknown>).isActive : null;
    if (!uuidPattern.test(userId) || typeof isActive !== "boolean") return NextResponse.json({ error: "Bilgiler geçersiz." }, { status: 400 });
    // Kendi hesabını kapatamadığı için sistemde her zaman en az bir aktif admin kalır.
    if (userId === actor.id) return NextResponse.json({ error: "Kendi hesabını kapatamazsın." }, { status: 409 });
    const updated = await withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(741029)");
      return client.query(`UPDATE users SET is_active = $2, technician_application = CASE WHEN $2 THEN NULL ELSE technician_application END, updated_at = now() WHERE id = $1`, [userId, isActive]);
    });
    if (!updated.rowCount) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
    return NextResponse.json({ isActive });
  } catch (error) {
    return errorResponse(error, "Hesap durumu değiştirilemedi.");
  }
}

// Yalnızca hiçbir iş kaydı olmayan hesap silinir; diğerleri geçmiş bozulmasın diye kapatılır.
export async function DELETE(_request: Request, context: Context) {
  try {
    const actor = await getCurrentUser(["admin"]);
    const { userId } = await context.params;
    if (!uuidPattern.test(userId)) return NextResponse.json({ error: "Bilgiler geçersiz." }, { status: 400 });
    if (userId === actor.id) return NextResponse.json({ error: "Kendi hesabını silemezsin." }, { status: 409 });
    const outcome = await withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(741029)");
      const target = await client.query(`SELECT id FROM users WHERE id = $1 FOR UPDATE`, [userId]);
      if (!target.rowCount) return { error: "Kullanıcı bulunamadı.", status: 404 } as const;
      const linked = await client.query<{ used: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM repair_requests WHERE customer_user_id = $1 OR assigned_technician_id = $1)
             OR EXISTS (SELECT 1 FROM repair_offers WHERE technician_id = $1 OR sent_by = $1)
             OR EXISTS (SELECT 1 FROM repair_deliveries WHERE courier_id = $1 OR assigned_by = $1)
             OR EXISTS (SELECT 1 FROM repair_tax_documents WHERE issuer_user_id = $1 OR recipient_user_id = $1) AS used`,
        [userId],
      );
      if (linked.rows[0].used) return { error: "Bu hesabın talep veya iş kayıtları var. Silmek yerine hesabı kapat.", status: 409 } as const;
      await client.query(`DELETE FROM users WHERE id = $1`, [userId]);
      return { ok: true } as const;
    });
    if ("error" in outcome) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Hesap silinemedi.");
  }
}
