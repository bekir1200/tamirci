import { NextResponse } from "next/server";
import { AuthenticationRequiredError, getCurrentUser, PermissionDeniedError } from "@/lib/authorization";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(error: unknown, fallback: string) {
  if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  if (error instanceof PermissionDeniedError) return NextResponse.json({ error: "Bu işlem için yetkin yok." }, { status: 403 });
  return NextResponse.json({ error: fallback }, { status: 500 });
}

// Harita için: son 12 saatte konum paylaşan aktif kuryeler.
export async function GET() {
  try {
    await getCurrentUser(["admin", "staff"]);
    const result = await query(
      `SELECT u.id, u.full_name AS name, l.latitude, l.longitude, l.accuracy_m AS accuracy,
              extract(epoch FROM now() - l.updated_at)::int AS age_seconds
       FROM courier_locations l JOIN users u ON u.id = l.courier_id
       WHERE u.role = 'courier' AND u.is_active = true AND l.updated_at > now() - interval '12 hours'
       ORDER BY u.full_name`,
    );
    return NextResponse.json({ locations: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error, "Konumlar yüklenemedi.");
  }
}

// Kurye yalnızca kendi konumunu yazabilir.
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser(["courier"]);
    const body = await request.json().catch(() => null) as { latitude?: unknown; longitude?: unknown; accuracy?: unknown } | null;
    const latitude = body?.latitude, longitude = body?.longitude;
    if (typeof latitude !== "number" || typeof longitude !== "number" || !(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) {
      return NextResponse.json({ error: "Konum geçersiz." }, { status: 400 });
    }
    const accuracy = typeof body?.accuracy === "number" && body.accuracy >= 0 && body.accuracy < 1_000_000 ? body.accuracy : null;
    await query(
      `INSERT INTO courier_locations (courier_id, latitude, longitude, accuracy_m) VALUES ($1, $2, $3, $4)
       ON CONFLICT (courier_id) DO UPDATE SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, accuracy_m = EXCLUDED.accuracy_m, updated_at = now()`,
      [user.id, latitude, longitude, accuracy],
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Konum kaydedilemedi.");
  }
}

// Paylaşım kapatılınca konum silinir.
export async function DELETE() {
  try {
    const user = await getCurrentUser(["courier"]);
    await query(`DELETE FROM courier_locations WHERE courier_id = $1`, [user.id]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Konum paylaşımı kapatılamadı.");
  }
}
