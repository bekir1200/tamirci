import type { AppRole } from "@/types/next-auth";

// Yönetim ve usta panelleri ayrı alt alanlarda çalışabilir. İkisi de boşsa kural yoktur
// ve herkes her adresten girer (yerel geliştirme, Vercel).
//   ADMIN_HOST=admin.alojetcep.ogrenhub.com        -> yalnızca admin ve görevli
//   TECHNICIAN_HOST=usta.alojetcep.ogrenhub.com    -> yalnızca usta
//   COURIER_HOST=kurye.alojetcep.ogrenhub.com      -> yalnızca kurye
// Ana adreste (müşteri, kurye) ayarlı alt alanların rolleri çalışmaz.
function clean(value: string | undefined) {
  return (value ?? "").trim().toLowerCase().replace(/:\d+$/, "");
}

export function roleAllowedOnHost(role: AppRole, hostHeader: string | null | undefined) {
  const adminHost = clean(process.env.ADMIN_HOST);
  const technicianHost = clean(process.env.TECHNICIAN_HOST);
  const courierHost = clean(process.env.COURIER_HOST);
  const host = clean(hostHeader ?? undefined);
  if (adminHost && host === adminHost) return role === "admin" || role === "staff";
  if (technicianHost && host === technicianHost) return role === "technician";
  if (courierHost && host === courierHost) return role === "courier";
  if (adminHost && (role === "admin" || role === "staff")) return false;
  if (technicianHost && role === "technician") return false;
  if (courierHost && role === "courier") return false;
  return true;
}
