import { NextResponse } from "next/server";
import { AuthenticationRequiredError, getCurrentUser } from "@/lib/authorization";
import { checkLocalLogin, setAccountPassword } from "@/lib/credentials";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    const body: unknown = await request.json();
    const values = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
    const current = typeof values.currentPassword === "string" ? values.currentPassword : "";
    const next = typeof values.newPassword === "string" ? values.newPassword : "";
    if (next.length < 6 || next.length > 128) return NextResponse.json({ error: "Yeni parola 6 ile 128 karakter arasında olmalı." }, { status: 400 });
    if (!(await consumeRateLimit(`password-change:${user.id}`, 10, 15))) return NextResponse.json({ error: "Çok fazla deneme yapıldı. Bir süre sonra tekrar dene." }, { status: 429 });
    if (!current || current.length > 128 || (await checkLocalLogin(user.email, current)).status === "invalid") {
      return NextResponse.json({ error: "Mevcut parolan hatalı." }, { status: 400 });
    }
    await setAccountPassword(user.id, next);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
    return NextResponse.json({ error: "Parola değiştirilemedi." }, { status: 500 });
  }
}
