import { redirect } from "next/navigation";
import { AuthenticationRequiredError, PermissionDeniedError, getCurrentUser } from "@/lib/authorization";
import { query } from "@/lib/db";
import CustomersClient, { type Customer } from "./customers-client";

export const dynamic = "force-dynamic";

type RequestRow = {
  id: string; reference: string; device: string; issue: string; status: string; created_at: Date;
  customer_user_id: string | null; customer_name: string; customer_phone: string; customer_email: string | null;
  customer_quote_amount: string | null;
};

export default async function CustomersPage() {
  let user;
  try {
    user = await getCurrentUser(["admin", "staff"]);
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/giris?next=%2Fpanel%2Fmusteriler");
    if (error instanceof PermissionDeniedError) redirect("/panel");
    throw error;
  }

  const [accounts, requests] = await Promise.all([
    query<{ id: string; full_name: string; email: string }>(
      `SELECT id, full_name, email FROM users WHERE role = 'customer' ORDER BY created_at DESC LIMIT 1000`,
    ),
    query<RequestRow>(
      `SELECT id, reference, device, issue, status, created_at, customer_user_id, customer_name, customer_phone, customer_email, customer_quote_amount
       FROM repair_requests ORDER BY created_at DESC LIMIT 2000`,
    ),
  ]);

  // Hesabı olan müşteri hesabıyla, hesabı olmayan (görevlinin açtığı talep) telefon numarasıyla gruplanır.
  const customers = new Map<string, Customer>(
    accounts.rows.map((row) => [row.id, { key: row.id, name: row.full_name, email: row.email, phones: [], hasAccount: true, requests: [] }]),
  );
  for (const row of requests.rows) {
    const key = row.customer_user_id ?? `tel:${row.customer_phone.replace(/\D/g, "").slice(-10)}`;
    let customer = customers.get(key);
    if (!customer) {
      customer = { key, name: row.customer_name, email: row.customer_email ?? "", phones: [], hasAccount: Boolean(row.customer_user_id), requests: [] };
      customers.set(key, customer);
    }
    if (row.customer_phone && !customer.phones.includes(row.customer_phone)) customer.phones.push(row.customer_phone);
    customer.requests.push({
      id: row.id, reference: row.reference, device: row.device, issue: row.issue, status: row.status,
      createdAt: row.created_at.toISOString(), price: row.customer_quote_amount === null ? null : Number(row.customer_quote_amount),
    });
  }
  // En son talep açan en üstte.
  const sorted = [...customers.values()].sort((a, b) => (b.requests[0]?.createdAt ?? "").localeCompare(a.requests[0]?.createdAt ?? ""));

  return <CustomersClient role={user.role} name={user.name} customers={sorted} />;
}
