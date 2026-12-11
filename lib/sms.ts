import "server-only";
import { getSettings } from "@/lib/settings";

// SMS gönderimi Netgsm REST v2 API üzerinden yapılır. Üç ayar da tanımlı
// değilse gönderim devre dışıdır.
export async function smsConfigured() {
  const settings = await getSettings();
  return Boolean(settings.netgsm_usercode && settings.netgsm_password && settings.netgsm_header);
}

// Netgsm numarayı 5XXXXXXXXX biçiminde bekler. Cep numarası değilse null döner.
export function normalizeMobile(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^(0090|90|0)(?=5\d{9}$)/, "");
  return /^5\d{9}$/.test(digits) ? digits : null;
}

export async function sendSms(to: string, message: string) {
  const settings = await getSettings();
  const credentials = Buffer.from(`${settings.netgsm_usercode}:${settings.netgsm_password}`).toString("base64");
  const response = await fetch("https://api.netgsm.com.tr/sms/rest/v2/send", {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/json" },
    // iysfilter "0": ticari olmayan bilgilendirme mesajı.
    body: JSON.stringify({ msgheader: settings.netgsm_header, encoding: "TR", iysfilter: "0", messages: [{ msg: message, no: to }] }),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json().catch(() => null) as { code?: string } | null;
  if (!response.ok || result?.code !== "00") throw new Error(`SMS provider responded with ${response.status}, code ${result?.code ?? "unknown"}`);
}
