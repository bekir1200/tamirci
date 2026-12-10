import { redirect } from "next/navigation";
import { AuthenticationRequiredError, getCurrentUser } from "@/lib/authorization";
import AccountClient from "./account-client";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  try {
    const user = await getCurrentUser();
    return <AccountClient role={user.role} name={user.name} email={user.email} />;
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) redirect("/giris?next=%2Fpanel%2Fhesabim");
    throw error;
  }
}
