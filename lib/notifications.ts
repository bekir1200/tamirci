import "server-only";
import { query } from "@/lib/db";
import { mailConfigured, sendMail } from "@/lib/mail";
import { normalizeMobile, sendSms, smsConfigured } from "@/lib/sms";

// sms: true olanlar SMS ile de gider; SMS ücretli olduğu için yalnızca müşterinin bilmesi gereken adımlar.
const statusMessages: Record<string, { subject: string; text: string; sms?: boolean }> = {
  waiting_customer: { subject: "Fiyat teklifin hazır", text: "Fiyat teklifin hazır, onayını bekliyoruz.", sms: true },
  in_repair: { subject: "Tamir işlemin başladı", text: "Cihazın tamir sürecine alındı." },
  waiting_parts: { subject: "Parça bekleniyor", text: "Tamir için gereken parça bekleniyor. Gelişmeleri sana bildireceğiz." },
  ready_for_delivery: { subject: "Cihazın hazır", text: "Tamir tamamlandı, cihazın teslimat için hazır.", sms: true },
  cancelled: { subject: "Talebin iptal edildi", text: "Talebin iptal edildi. Sorun varsa ekibimizle iletişime geçebilirsin.", sms: true },
  delivered: { subject: "Cihazın teslim edildi", text: "Cihazın teslim edildi ve talebin tamamlandı. Bizi tercih ettiğin için teşekkür ederiz." },
};

// Talep durumu değiştiğinde müşteriye e-posta ve SMS gönderir. Hata talep işlemini bozmaz.
export async function notifyCustomerOfStatus(requestId: string, status: string) {
  const template = statusMessages[status];
  if (!template) return;
  try {
    const [mail, sms] = await Promise.all([mailConfigured(), smsConfigured()]);
    if (!mail && !(template.sms && sms)) return;
    const result = await query<{ customer_email: string | null; customer_phone: string | null; reference: string; device: string; customer_quote_amount: string | null }>(
      `SELECT customer_email, customer_phone, reference, device, customer_quote_amount FROM repair_requests WHERE id = $1`,
      [requestId],
    );
    const row = result.rows[0];
    if (!row) return;
    const price = status === "waiting_customer" && row.customer_quote_amount !== null
      ? ` Toplam ücret: ${Number(row.customer_quote_amount).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} TL.`
      : "";
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    const phone = row.customer_phone ? normalizeMobile(row.customer_phone) : null;
    const jobs: Promise<void>[] = [];
    if (mail && row.customer_email) {
      jobs.push(sendMail({
        to: row.customer_email,
        subject: `${template.subject} (${row.reference})`,
        text: `Merhaba,\n\n${row.device} için talep no ${row.reference}: ${template.text}${price}\n\nTalebini AloJetCep panelinden takip edebilirsin.${site ? `\n${site}/panel` : ""}`,
      }));
    }
    if (template.sms && sms && phone) {
      jobs.push(sendSms(phone, `AloJetCep ${row.reference}: ${template.text}${price}${site ? ` ${site}/panel` : ""}`));
    }
    // Biri başarısız olsa da diğeri gider.
    for (const outcome of await Promise.allSettled(jobs)) {
      if (outcome.status === "rejected") console.error("Customer notification failed:", outcome.reason instanceof Error ? outcome.reason.message : "Unknown error");
    }
  } catch (error) {
    console.error("Customer notification failed:", error instanceof Error ? error.message : "Unknown error");
  }
}
