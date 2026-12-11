import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Truck } from "lucide-react";
import { AuthenticationRequiredError, PermissionDeniedError, getCurrentUser } from "@/lib/authorization";
import { query } from "@/lib/db";
import PanelSidebar from "../panel-sidebar";
import CourierMap from "./courier-map";

export const dynamic = "force-dynamic";

const deliveryLabels: Record<string, string> = { assigned: "Atandı", accepted: "Kabul etti", picked_up: "Cihaz kuryede", at_shop: "Cihaz ustada", returning: "Müşteriye götürüyor", delivered: "Teslim etti" };

type Courier = { id: string; full_name: string; email: string; city: string | null; district: string | null; available: boolean; completed: number };
type Job = { courier_id: string; id: string; status: string; reference: string; device: string; customer_name: string; city: string; district: string };

export default async function CouriersPage() {
  let user;
  try {
    user = await getCurrentUser(["admin", "staff"]);
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/giris?next=%2Fpanel%2Fkuryeler");
    if (error instanceof PermissionDeniedError) redirect("/panel");
    throw error;
  }

  const [couriers, jobs] = await Promise.all([
    query<Courier>(
      `SELECT u.id, u.full_name, u.email, u.city, u.district, u.available,
              (SELECT count(*)::int FROM repair_deliveries d WHERE d.courier_id = u.id AND d.status = 'delivered') AS completed
       FROM users u WHERE u.role = 'courier' AND u.is_active = true
       ORDER BY u.available DESC, u.full_name LIMIT 200`,
    ),
    query<Job>(
      `SELECT d.courier_id, d.id, d.status, r.reference, r.device, r.customer_name, r.city, r.district
       FROM repair_deliveries d JOIN repair_requests r ON r.id = d.request_id
       WHERE d.status <> 'delivered' AND r.status <> 'cancelled'
       ORDER BY d.updated_at DESC LIMIT 500`,
    ),
  ]);

  return <div className="subpage-layout app-shell"><PanelSidebar role={user.role} name={user.name} active="couriers"/><main className="operations-page subpage-main">
    <header className="operations-header"><Link href="/panel"><ArrowLeft size={18}/> Panele dön</Link><span>AloJetCep · {user.role === "admin" ? "Admin" : "Görevli"}</span></header>
    <div className="operations-main">
      <div className="operations-title"><div><span className="request-eyebrow">TESLİMAT</span><h1>Kuryeler</h1><p>Kimin elinde hangi cihaz var, kaç teslimat yapmış.</p></div></div>
      <CourierMap />
      {couriers.rows.length === 0 ? <div className="operations-empty">
        <p>Henüz kurye yok.</p>
        <p>{user.role === "admin" ? <>Kurye eklemek için kişi siteye üye olsun, sonra <Link href="/admin/users">Kullanıcı ve roller</Link> sayfasından rolünü “Kurye” yap.</> : "Kurye eklemesi için admine haber ver."}</p>
      </div> : <div className="courier-grid">{couriers.rows.map((courier) => {
        const active = jobs.rows.filter((job) => job.courier_id === courier.id);
        return <section className="operations-detail" key={courier.id}>
          <div className="operations-detail-heading"><div><h2><Truck size={18}/> {courier.full_name}</h2><small>{[courier.district, courier.city].filter(Boolean).join(", ") || courier.email}</small></div><span className={`operations-pill ${courier.available ? "is-done" : ""}`}>{courier.available ? "Müsait" : "Meşgul"}</span></div>
          <span>{active.length} açık görev · {courier.completed} teslimat tamamladı</span>
          <div className="operations-history">{active.length ? active.map((job) => <div key={job.id}><span>{job.reference} · {job.device} · {job.customer_name} · {job.district}, {job.city}</span><strong>{deliveryLabels[job.status] ?? job.status}</strong></div>) : <p>Şu anda üzerinde görev yok.</p>}</div>
        </section>;
      })}</div>}
    </div>
  </main></div>;
}
