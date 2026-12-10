import { NextResponse } from "next/server";
import { AuthenticationRequiredError, getCurrentUser, PermissionDeniedError } from "@/lib/authorization";
import { withTransaction } from "@/lib/db";
import { notifyCustomerOfStatus } from "@/lib/notifications";
import type { AppRole } from "@/types/next-auth";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ requestId: string }> };
const validStatuses = new Set(["reviewing", "diagnosing", "quote_review", "waiting_customer", "approved", "in_repair", "waiting_parts", "ready_for_delivery", "cancelled"]);
// Usta: teşhis (cihaz gelmeden) → görevli onaylı teklif → müşteri onayı → tamir.
// Ek iş her zaman teklif olarak görevliye gider; doğrudan müşteriye gönderilemez.
const technicianTransitions: Record<string, string[]> = {
  assigned: ["diagnosing"],
  diagnosing: ["quote_review"],
  approved: ["in_repair"],
  in_repair: ["quote_review", "waiting_parts", "ready_for_delivery"],
  waiting_parts: ["in_repair"],
};
// Bu durumlarda talebe usta atanmış olmalı.
const requiresTechnicianStatuses = ["diagnosing", "quote_review", "waiting_customer", "approved", "in_repair", "waiting_parts", "ready_for_delivery"];

function statusError(error: unknown) {
  if (error instanceof AuthenticationRequiredError) return NextResponse.json({ error: "Giriş yapman gerekiyor." }, { status: 401 });
  if (error instanceof PermissionDeniedError) return NextResponse.json({ error: "Bu işlem için yetkin yok." }, { status: 403 });
  return NextResponse.json({ error: "Durum güncellenemedi. Tekrar dene." }, { status: 500 });
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const actor = await getCurrentUser();
    const { requestId } = await context.params;
    const body: unknown = await request.json();
    const nextStatus = body && typeof body === "object" ? (body as Record<string, unknown>).status : null;
    const noteValue = body && typeof body === "object" ? (body as Record<string, unknown>).note : undefined;
    const note = typeof noteValue === "string" ? noteValue.trim() : "";
    const amountValue = body && typeof body === "object" ? (body as Record<string, unknown>).amount : undefined;
    const amount = typeof amountValue === "number" && Number.isFinite(amountValue) && amountValue >= 0 && amountValue <= 10_000_000 ? amountValue.toFixed(2) : null;
    if (typeof nextStatus !== "string" || !validStatuses.has(nextStatus)) {
      return NextResponse.json({ error: "Geçerli bir talep durumu seç." }, { status: 400 });
    }
    // Teklif ve görevlinin müşteriye gönderme / ustaya geri gönderme adımlarında açıklama zorunlu.
    const noteRequired = (nextStatus === "quote_review" && actor.role !== "customer") || nextStatus === "waiting_customer" || (nextStatus === "diagnosing" && actor.role !== "technician");
    if (note.length > 1000 || (noteRequired && note.length < 3)) return NextResponse.json({ error: "Teşhis ve yapılacak işlemi açıklayın (3–1000 karakter)." }, { status: 400 });
    // Usta teklif gönderirken kendi ücretini, görevli müşteriye gönderirken müşteri fiyatını yazar.
    const amountRequired = nextStatus === "waiting_customer" || (nextStatus === "quote_review" && actor.role === "technician");
    if (amountRequired && amount === null) return NextResponse.json({ error: "Teklif tutarını yazın." }, { status: 400 });
    if (note && !["technician", "staff", "admin"].includes(actor.role)) return NextResponse.json({ error: "Bu işlem için yetkin yok." }, { status: 403 });

    const result = await withTransaction(async (client) => {
      const selected = await client.query(
        `SELECT id, reference, status, customer_user_id, assigned_technician_id, quote_rejected_at,
                EXISTS (SELECT 1 FROM repair_financials f WHERE f.request_id = repair_requests.id AND f.customer_sale_amount IS NOT NULL) AS has_approved_price,
                (SELECT status FROM repair_deliveries WHERE request_id = repair_requests.id) AS delivery_status
         FROM repair_requests WHERE id = $1 FOR UPDATE`,
        [requestId],
      );
      const repair = selected.rows[0];
      if (!repair) return { error: "Talep bulunamadı.", httpStatus: 404 } as const;
      if (repair.status === nextStatus) return { error: "Talep zaten bu durumda.", httpStatus: 409 } as const;
      if (["completed", "cancelled"].includes(repair.status)) return { error: "Tamamlanmış veya iptal edilmiş talep değiştirilemez.", httpStatus: 409 } as const;
      if (requiresTechnicianStatuses.includes(nextStatus) && !repair.assigned_technician_id) return { error: "Önce talebe bir usta atanmalı.", httpStatus: 409 } as const;
      if (nextStatus === "in_repair" && repair.delivery_status && repair.delivery_status !== "at_shop") return { error: "Cihaz ustaya teslim edilmeden tamir başlatılamaz.", httpStatus: 409 } as const;
      if (nextStatus === "cancelled" && ["picked_up", "at_shop", "returning"].includes(repair.delivery_status)) return { error: "Cihaz teslimat sürecindeyken talep iptal edilemez.", httpStatus: 409 } as const;

      const allowedRoles: AppRole[] = ["admin"];
      const rejecting = actor.role === "customer" && nextStatus === "quote_review";
      // Müşteri ek işi reddettiyse, daha önce onayladığı işle tamire devam edilebilir.
      const resumeWithoutExtra = repair.status === "quote_review" && nextStatus === "in_repair" && Boolean(repair.quote_rejected_at) && repair.has_approved_price;
      if (actor.role === "technician") {
        if (repair.assigned_technician_id !== actor.id || !technicianTransitions[repair.status]?.includes(nextStatus)) {
          return { error: "Bu talebin durumunu bu aşamada değiştiremezsin.", httpStatus: 403 } as const;
        }
      } else if (actor.role === "customer") {
        if (repair.customer_user_id !== actor.id || repair.status !== "waiting_customer" || (nextStatus !== "approved" && !rejecting)) {
          return { error: "Bu talep için şu anda onay verilemiyor.", httpStatus: 403 } as const;
        }
      } else if (actor.role === "staff") {
        // Görevli: yeni talebi incelemeye alır, usta teklifini onaylayıp müşteriye gönderir ya da ustaya geri gönderir.
        const staffReview = repair.status === "quote_review" && (nextStatus === "waiting_customer" || nextStatus === "diagnosing");
        const staffIntake = nextStatus === "reviewing" || nextStatus === "cancelled";
        if (!staffReview && !staffIntake && !resumeWithoutExtra) {
          return { error: "Görevli bu durum değişikliğini yapamaz.", httpStatus: 403 } as const;
        }
        if (nextStatus === "reviewing" && repair.status !== "new") return { error: "Bu talep artık inceleme aşamasına alınamaz.", httpStatus: 409 } as const;
      } else if (!allowedRoles.includes(actor.role)) {
        return { error: "Bu işlem için yetkin yok.", httpStatus: 403 } as const;
      }

      await client.query(`UPDATE repair_requests SET status = $1, repair_notes = COALESCE($3, repair_notes), updated_at = now() WHERE id = $2`, [nextStatus, requestId, note || null]);
      if (rejecting) {
        await client.query(`UPDATE repair_requests SET quote_rejected_at = now() WHERE id = $1`, [requestId]);
        await client.query(`INSERT INTO repair_events (request_id, actor_id, event_type) VALUES ($1, $2, 'quote_rejected')`, [requestId, actor.id]);
      } else if (nextStatus === "quote_review") {
        // Yeni usta teklifi: önceki müşteri fiyatı geçersiz.
        await client.query(`UPDATE repair_requests SET technician_quote_amount = $2, customer_quote_amount = NULL, quote_rejected_at = NULL WHERE id = $1`, [requestId, amount]);
      } else if (nextStatus === "waiting_customer") {
        await client.query(`UPDATE repair_requests SET customer_quote_amount = $2, quote_rejected_at = NULL WHERE id = $1`, [requestId, amount]);
      } else if (nextStatus === "approved") {
        // Onaylanan tutarlar kazanç raporuna esas olur.
        await client.query(
          `INSERT INTO repair_financials (request_id, customer_sale_amount, technician_cost_amount, updated_by)
           SELECT id, customer_quote_amount, technician_quote_amount, $2 FROM repair_requests WHERE id = $1
           ON CONFLICT (request_id) DO UPDATE SET
             customer_sale_amount = COALESCE(EXCLUDED.customer_sale_amount, repair_financials.customer_sale_amount),
             technician_cost_amount = COALESCE(EXCLUDED.technician_cost_amount, repair_financials.technician_cost_amount),
             updated_by = EXCLUDED.updated_by, updated_at = now()`,
          [requestId, actor.id],
        );
      } else if (resumeWithoutExtra) {
        await client.query(
          `UPDATE repair_requests r SET customer_quote_amount = f.customer_sale_amount, technician_quote_amount = f.technician_cost_amount, quote_rejected_at = NULL
           FROM repair_financials f WHERE r.id = $1 AND f.request_id = r.id`,
          [requestId],
        );
      } else {
        await client.query(`UPDATE repair_requests SET quote_rejected_at = NULL WHERE id = $1`, [requestId]);
      }
      if (nextStatus === "cancelled") {
        const cancelledOffers = await client.query(`UPDATE repair_offers SET status = 'cancelled', responded_at = now() WHERE request_id = $1 AND status = 'pending' RETURNING id, technician_id`, [requestId]);
        for (const offer of cancelledOffers.rows) {
          await client.query(`INSERT INTO repair_events (request_id, actor_id, event_type, details) VALUES ($1, $2, 'offer_cancelled', $3::jsonb)`, [requestId, actor.id, JSON.stringify({ offerId: offer.id, technicianId: offer.technician_id, reason: "request_cancelled" })]);
        }
      }
      await client.query(
        `INSERT INTO repair_events (request_id, actor_id, event_type, from_status, to_status)
         VALUES ($1, $2, 'status_changed', $3, $4)`,
        [requestId, actor.id, repair.status, nextStatus],
      );
      return { reference: repair.reference, status: nextStatus } as const;
    });

    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.httpStatus });
    await notifyCustomerOfStatus(requestId, nextStatus);
    return NextResponse.json({ request: result });
  } catch (error) {
    return statusError(error);
  }
}
