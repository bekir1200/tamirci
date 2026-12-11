import { NextResponse } from "next/server";
import { createAccountToken } from "@/lib/account-tokens";
import { registerTechnicianApplication } from "@/lib/credentials";
import { DatabaseConfigurationError } from "@/lib/db";
import { mailConfigured, sendMail, siteUrl } from "@/lib/mail";
import { provinces } from "@/lib/provinces";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

function isEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function text(values: Record<string, unknown>, key: string) {
  return typeof values[key] === "string" ? (values[key] as string).trim() : "";
}

// Usta başvurusu: hesap pasif açılır; admin onaylamadan giriş yapılamaz ve talepleri görülmez.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Form bilgileri okunamadı." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Form bilgileri geçersiz." }, { status: 400 });

  const values = body as Record<string, unknown>;
  const name = text(values, "name");
  const email = text(values, "email");
  const password = typeof values.password === "string" ? values.password : "";
  const shopName = text(values, "shopName");
  const shopPhone = text(values, "shopPhone");
  const city = text(values, "city");
  const district = text(values, "district");
  const shopAddress = text(values, "shopAddress");

  if (values.consent !== true) return NextResponse.json({ error: "İletişim onayını işaretlemelisin." }, { status: 400 });
  if (shopAddress.length < 10 || shopAddress.length > 300) return NextResponse.json({ error: "Atölye adresi 10 ile 300 karakter arasında olmalı." }, { status: 400 });
  if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "Ad soyad 2 ile 80 karakter arasında olmalı." }, { status: 400 });
  if (!isEmail(email)) return NextResponse.json({ error: "Geçerli bir e-posta adresi gir." }, { status: 400 });
  if (password.length < 6 || password.length > 128) return NextResponse.json({ error: "Parola 6 ile 128 karakter arasında olmalı." }, { status: 400 });
  if (shopName.length < 2 || shopName.length > 120) return NextResponse.json({ error: "Atölye adı 2 ile 120 karakter arasında olmalı." }, { status: 400 });
  if (!/^[+]?[0-9 ()-]{10,20}$/.test(shopPhone)) return NextResponse.json({ error: "Geçerli bir telefon numarası gir." }, { status: 400 });
  if (!(provinces as readonly string[]).includes(city)) return NextResponse.json({ error: "İl seç." }, { status: 400 });
  if (district.length < 2 || district.length > 50) return NextResponse.json({ error: "İlçe 2 ile 50 karakter arasında olmalı." }, { status: 400 });

  try {
    if (!(await consumeRateLimit(`usta-signup:${clientIp(request)}`, 5, 60))) {
      return NextResponse.json({ error: "Çok fazla deneme yapıldı. Bir süre sonra tekrar dene." }, { status: 429 });
    }
    const verificationRequired = await mailConfigured();
    const result = await registerTechnicianApplication({ name, email, password, verified: !verificationRequired, shopName, shopPhone, shopAddress, city, district });
    if (!result.ok) return NextResponse.json({ error: "Bu e-posta adresiyle bir hesap zaten var." }, { status: 409 });

    if (verificationRequired) {
      const token = await createAccountToken(result.account.id, "email_verify", 60 * 24);
      const link = `${siteUrl(request)}/api/dogrula?token=${encodeURIComponent(token)}`;
      try {
        await sendMail({
          to: result.account.email,
          subject: "AloJetCep usta başvurunu doğrula",
          text: `Merhaba ${result.account.name},\n\nUsta başvurunu almak için e-posta adresini bu bağlantıyla doğrula (24 saat geçerli):\n${link}\n\nBaşvuruyu sen yapmadıysan bu e-postayı yok sayabilirsin.`,
        });
      } catch (error) {
        console.error("Verification mail failed:", error instanceof Error ? error.message : "Unknown error");
      }
    }
    return NextResponse.json({ ok: true, verificationRequired }, { status: 201 });
  } catch (error) {
    if (error instanceof DatabaseConfigurationError) return NextResponse.json({ error: "Başvuru şu anda alınamıyor. Lütfen daha sonra tekrar dene." }, { status: 503 });
    console.error("Technician application failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Başvuru alınamadı. Biraz sonra tekrar dene." }, { status: 500 });
  }
}
