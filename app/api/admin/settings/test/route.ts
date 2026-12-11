import { NextResponse } from "next/server";
import { AuthenticationRequiredError, PermissionDeniedError, getCurrentUser } from "@/lib/authorization";
import { mailConfigured, sendMail } from "@/lib/mail";
import { consumeRateLimit } from "@/lib/rate-limit";
import { normalizeMobile, sendSms, smsConfigured } from "@/lib/sms";

export const runtime = "nodejs";

// Kaydedilmiş anahtarlarla adminin yazdığı adrese tek bir deneme mesajı gönderir.
export async function POST(request: Request) {
  try {
    const admin = await getCurrentUser(["admin"]);
    const body = await request.json().catch(() => null) as { channel?: unknown; to?: unknown } | null;
    const to = typeof body?.to === "string" ? body.to.trim() : "";
    if (body?.channel !== "sms" && body?.channel !== "email") return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
    if (!(await consumeRateLimit(`settings-test:${admin.id}`, 5, 10))) return NextResponse.json({ error: "Çok fazla deneme yaptın. Biraz bekle." }, { status: 429 });

    if (body.channel === "sms") {
      const phone = normalizeMobile(to);
      if (!phone) return NextResponse.json({ error: "Geçerli bir cep numarası yaz (05XX…)." }, { status: 400 });
      if (!(await smsConfigured())) return NextResponse.json({ error: "Önce SMS ayarlarının üçünü de kaydet." }, { status: 400 });
      await sendSms(phone, "AloJetCep deneme mesajı. SMS ayarların çalışıyor.");
    } else {
      if (to.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return NextResponse.json({ error: "Geçerli bir e-posta adresi yaz." }, { status: 400 });
      if (!(await mailConfigured())) return NextResponse.json({ error: "Önce API anahtarını ve gönderen adresini kaydet." }, { status: 400 });
      await sendMail({ to, subject: "AloJetCep deneme e-postası", text: "E-posta ayarların çalışıyor." });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
    if (error instanceof PermissionDeniedError) return NextResponse.json({ error: "Bu işlem için yetkin yok." }, { status: 403 });
    const detail = error instanceof Error ? error.message : "Unknown error";
    console.error("Settings test message failed:", detail);
    return NextResponse.json({ error: `Gönderilemedi, anahtarları kontrol et. (${detail})` }, { status: 502 });
  }
}
