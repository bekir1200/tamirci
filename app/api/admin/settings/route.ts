import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { AuthenticationRequiredError, PermissionDeniedError, getCurrentUser } from "@/lib/authorization";
import { saveSettings } from "@/lib/settings";
import { settingFields } from "@/lib/settings-fields";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    const admin = await getCurrentUser(["admin"]);
    const body = await request.json().catch(() => null) as { values?: unknown } | null;
    const input = body?.values;
    if (!input || typeof input !== "object" || Array.isArray(input)) return NextResponse.json({ error: "Form bilgileri geçersiz." }, { status: 400 });

    const changes: Record<string, string | null> = {};
    for (const [key, raw] of Object.entries(input)) {
      const field = settingFields.find((item) => item.key === key);
      if (!field || (raw !== null && typeof raw !== "string")) return NextResponse.json({ error: "Bilinmeyen veya geçersiz ayar." }, { status: 400 });
      const value = raw?.trim() ?? "";
      const max = field.max ?? 500;
      if (value.length > max) return NextResponse.json({ error: `${field.label} en fazla ${max} karakter olabilir.` }, { status: 400 });
      if (!field.multiline && /[\r\n]/.test(value)) return NextResponse.json({ error: `${field.label} tek satır olmalı.` }, { status: 400 });
      if (key === "microsoft_issuer" && value && !value.startsWith("https://")) return NextResponse.json({ error: "Issuer adresi https:// ile başlamalı." }, { status: 400 });
      changes[key] = value || null;
    }

    await saveSettings(changes, admin.id);
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
    if (error instanceof PermissionDeniedError) return NextResponse.json({ error: "Bu işlem için yetkin yok." }, { status: 403 });
    console.error("Settings could not be saved:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Ayarlar kaydedilemedi." }, { status: 500 });
  }
}
