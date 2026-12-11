import { getSettings } from "@/lib/settings";
import { ContactProvider } from "./contact-context";

// Yan menüdeki destek kutusu iletişim bilgisini site ayarlarından alır.
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return <ContactProvider value={{ phone: settings.business_phone, email: settings.business_email }}>{children}</ContactProvider>;
}
