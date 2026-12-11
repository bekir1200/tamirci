import "server-only";
import { getSettings } from "@/lib/settings";

// E-posta gönderimi Resend API üzerinden yapılır. API anahtarı ve gönderen adresi
// tanımlı değilse gönderim devre dışıdır; bu durumda e-posta doğrulama istenmez.
export async function mailConfigured() {
  const settings = await getSettings();
  return Boolean(settings.resend_api_key && settings.mail_from);
}

export class MailNotConfiguredError extends Error {
  constructor() {
    super("Mail is not configured");
    this.name = "MailNotConfiguredError";
  }
}

export async function sendMail(input: { to: string; subject: string; text: string }) {
  const settings = await getSettings();
  if (!settings.resend_api_key || !settings.mail_from) throw new MailNotConfiguredError();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.resend_api_key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: settings.mail_from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Mail provider responded with ${response.status}`);
}

export function siteUrl(request: Request) {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  // Vercel'de istek başlığına güvenmek yerine projenin yayın alan adı kullanılır.
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return production ? `https://${production}` : new URL(request.url).origin;
}
