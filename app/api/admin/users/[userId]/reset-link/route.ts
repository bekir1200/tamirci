import { NextResponse } from "next/server";
import { createAccountToken } from "@/lib/account-tokens";
import { AuthenticationRequiredError, getCurrentUser, PermissionDeniedError } from "@/lib/authorization";
import { query } from "@/lib/db";
import { siteUrl } from "@/lib/mail";

export const runtime = "nodejs";

type Context = { params: Promise<{ userId: string }> };

// Admin, e-posta servisi olmadan kullanıcıya iletebileceği tek kullanımlık bağlantı üretir.
export async function POST(request: Request, context: Context) {
  try {
    await getCurrentUser(["admin"]);
    const { userId } = await context.params;
    const result = await query<{ id: string }>(
      `SELECT id FROM users WHERE id::text = $1 AND is_active = true AND password_hash IS NOT NULL`,
      [userId],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Bu hesap kapalı ya da parolayla giriş kullanmıyor." }, { status: 409 });
    const token = await createAccountToken(result.rows[0].id, "password_reset", 60);
    const link = `${siteUrl(request)}/parola-sifirla/yeni?token=${encodeURIComponent(token)}`;
    return NextResponse.json({ link }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
    if (error instanceof PermissionDeniedError) return NextResponse.json({ error: "Bu işlem yalnızca admin için açık." }, { status: 403 });
    return NextResponse.json({ error: "Bağlantı üretilemedi." }, { status: 500 });
  }
}
