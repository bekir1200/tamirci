import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthenticationRequiredError, PermissionDeniedError, getCurrentUser } from "@/lib/authorization";
import { query } from "@/lib/db";
import PanelSidebar from "../panel-sidebar";
import { formatMoney } from "../panel-data";

export const dynamic = "force-dynamic";

type MonthRow = { month: string; jobs: number; revenue: string; cost: string; profit: string; missing: number };

const monthName = (month: string) => new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

export default async function ReportPage() {
  let admin;
  try {
    admin = await getCurrentUser(["admin"]);
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/giris?next=%2Fpanel%2Frapor");
    if (error instanceof PermissionDeniedError) redirect("/panel");
    throw error;
  }

  // Ciro ve kâr yalnızca iki tutarı da belli, tamamlanmış işlerden hesaplanır; eksikler ayrıca sayılır.
  const [months, open] = await Promise.all([
    query<MonthRow>(
      `WITH done AS (
         SELECT r.id, COALESCE((SELECT max(e.created_at) FROM repair_events e WHERE e.request_id = r.id AND e.to_status = 'completed' AND e.event_type = 'status_changed'), r.updated_at) AS completed_at,
                f.customer_sale_amount AS sale, f.technician_cost_amount AS cost
         FROM repair_requests r LEFT JOIN repair_financials f ON f.request_id = r.id
         WHERE r.status = 'completed'
       )
       SELECT to_char(completed_at AT TIME ZONE 'Europe/Istanbul', 'YYYY-MM') AS month,
              count(*)::int AS jobs,
              COALESCE(sum(sale) FILTER (WHERE sale IS NOT NULL AND cost IS NOT NULL), 0) AS revenue,
              COALESCE(sum(cost) FILTER (WHERE sale IS NOT NULL AND cost IS NOT NULL), 0) AS cost,
              COALESCE(sum(sale - cost), 0) AS profit,
              count(*) FILTER (WHERE sale IS NULL OR cost IS NULL)::int AS missing
       FROM done GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
    ),
    query<{ jobs: number; revenue: string }>(
      `SELECT count(*)::int AS jobs, COALESCE(sum(f.customer_sale_amount), 0) AS revenue
       FROM repair_requests r JOIN repair_financials f ON f.request_id = r.id
       WHERE r.status NOT IN ('completed', 'cancelled') AND f.customer_sale_amount IS NOT NULL`,
    ),
  ]);

  const currentMonth = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Europe/Istanbul" }).format(new Date()).slice(0, 7);
  const current = months.rows.find((row) => row.month === currentMonth);
  const cards = [
    ["Bu ay ciro", formatMoney(Number(current?.revenue ?? 0))],
    ["Bu ay usta maliyeti", formatMoney(Number(current?.cost ?? 0))],
    ["Bu ay kâr", formatMoney(Number(current?.profit ?? 0))],
    ["Bu ay tamamlanan iş", String(current?.jobs ?? 0)],
  ];
  const pending = open.rows[0];

  return <div className="subpage-layout app-shell"><PanelSidebar role={admin.role} name={admin.name} active="report"/><main className="billing-page subpage-main">
    <header className="billing-header"><Link href="/panel"><ArrowLeft size={18}/> Panele dön</Link><span>AloJetCep · Finans</span></header>
    <div className="billing-main">
      <div className="billing-title"><span className="request-eyebrow">YÖNETİM</span><h1>Kazanç raporu</h1><p>Tamamlanan işlerin cirosu, usta maliyeti ve kârı.</p></div>
      <div className="report-cards">{cards.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      <p className="report-note">Devam eden onaylı işler: <strong>{pending?.jobs ?? 0}</strong> · beklenen ciro <strong>{formatMoney(Number(pending?.revenue ?? 0))}</strong></p>
      <section className="billing-list"><div className="billing-list-heading"><div><h2>Aylık döküm</h2><p>Son 12 ay</p></div></div>
        {months.rows.length === 0 ? <p className="billing-empty">Henüz tamamlanan iş yok.</p> : <div className="report-table"><table>
          <thead><tr><th>Ay</th><th>İş</th><th>Ciro</th><th>Usta maliyeti</th><th>Kâr</th></tr></thead>
          <tbody>{months.rows.map((row) => <tr key={row.month}><td>{monthName(row.month)}{row.missing > 0 && <small>{row.missing} işte tutar eksik, toplama katılmadı</small>}</td><td>{row.jobs}</td><td>{formatMoney(Number(row.revenue))}</td><td>{formatMoney(Number(row.cost))}</td><td><strong>{formatMoney(Number(row.profit))}</strong></td></tr>)}</tbody>
        </table></div>}
      </section>
    </div>
  </main></div>;
}
