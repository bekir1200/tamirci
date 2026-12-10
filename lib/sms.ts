import "server-only";

// SMS gönderimi Netgsm REST v2 API üzerinden yapılır. Üç değişken de tanımlı
// değilse gönderim devre dışıdır.
export function smsConfigured() {
  return Boolean(process.env.NETGSM_USERCODE && process.env.NETGSM_PASSWORD && process.env.NETGSM_HEADER);
}

// Netgsm numarayı 5XXXXXXXXX biçiminde bekler. Cep numarası değilse null döner.
export function normalizeMobile(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^(0090|90|0)(?=5\d{9}$)/, "");
  return /^5\d{9}$/.test(digits) ? digits : null;
}

export async function sendSms(to: string, message: string) {
  const credentials = Buffer.from(`${process.env.NETGSM_USERCODE}:${process.env.NETGSM_PASSWORD}`).toString("base64");
  const response = await fetch("https://api.netgsm.com.tr/sms/rest/v2/send", {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/json" },
    // iysfilter "0": ticari olmayan bilgilendirme mesajı.
    body: JSON.stringify({ msgheader: process.env.NETGSM_HEADER, encoding: "TR", iysfilter: "0", messages: [{ msg: message, no: to }] }),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json().catch(() => null) as { code?: string } | null;
  if (!response.ok || result?.code !== "00") throw new Error(`SMS provider responded with ${response.status}, code ${result?.code ?? "unknown"}`);
}
