import { redirect } from "next/navigation";
import { AuthenticationRequiredError, PermissionDeniedError, getCurrentUser } from "@/lib/authorization";
import { getSettingsForAdmin } from "@/lib/settings";
import SettingsClient from "./settings-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Site ayarları | AloJetCep" };

export default async function SettingsPage() {
  let admin;
  try {
    admin = await getCurrentUser(["admin"]);
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/giris?next=%2Fpanel%2Fayarlar");
    if (error instanceof PermissionDeniedError) redirect("/panel");
    throw error;
  }
  return <SettingsClient name={admin.name} email={admin.email} settings={await getSettingsForAdmin()} />;
}
