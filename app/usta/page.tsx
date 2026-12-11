import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BadgeCheck, Banknote, ClipboardCheck, MapPin, Send, ShieldCheck, Wrench } from "lucide-react";
import UstaAuth from "./usta-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Usta başvurusu ve girişi | AloJetCep",
  description: "Telefon tamircisi misin? AloJetCep usta ağına başvur, bölgendeki onaylı tamir taleplerini panelinden yönet.",
};

export default async function TechnicianLandingPage({ searchParams }: { searchParams: Promise<{ mod?: string }> }) {
  const { mod } = await searchParams;
  // Usta alt alanı ayarlıysa sayfa yalnızca orada açılır; oturum çerezi o adrese özeldir.
  const technicianHost = (process.env.TECHNICIAN_HOST ?? "").trim().toLowerCase();
  const host = ((await headers()).get("host") ?? "").toLowerCase().replace(/:\d+$/, "");
  if (technicianHost && host !== technicianHost) redirect(`https://${technicianHost}/usta${mod ? `?mod=${encodeURIComponent(mod)}` : ""}`);

  return (
    <main className="landing-page usta-page">
      <header className="landing-header">
        <Link className="landing-brand" href="/usta" aria-label="AloJetCep usta sayfası">
          <Image className="landing-brand-logo" src="/brand/alojetcep-logo.png" alt="AloJetCep" width={280} height={196} priority />
        </Link>
        <nav className="landing-nav" aria-label="Usta menüsü">
          <a href="#nasil-calisir">Nasıl çalışır?</a>
          <a href="#avantajlar">Avantajlar</a>
        </nav>
        <Link className="landing-login" href="/usta?mod=giris">Giriş yap</Link>
      </header>

      <section className="usta-hero">
        <div className="usta-copy">
          <span className="hero-eyebrow"><span className="eyebrow-spark"><Wrench size={14} /></span> USTALAR İÇİN</span>
          <h1>Tamir işini <span>sana getiriyoruz.</span></h1>
          <p className="hero-description">Müşteri bulmak için reklam peşinde koşma. Bölgendeki talepler ekibimizce incelenir, sana uygun olanlar teklif olarak panelinde görünür.</p>
          <ul className="usta-points">
            <li><BadgeCheck size={18} /> Başvuru ücretsiz, onay sonrası panele girersin</li>
            <li><ClipboardCheck size={18} /> Teklifler görevli onayıyla sana ulaşır</li>
            <li><ShieldCheck size={18} /> Müşteri bilgileri yalnızca sana atanan işte açılır</li>
          </ul>
        </div>
        <UstaAuth initialMode={mod === "giris" ? "login" : "apply"} />
      </section>

      <section className="how-section" id="nasil-calisir">
        <div className="section-heading"><span className="section-kicker">BASİT VE ANLAŞILIR</span><h2>Üç adımda işe başla</h2><p>Başvurudan ilk işe kadar süreç şöyle ilerler.</p></div>
        <div className="steps-grid">
          <article className="step-card"><span className="step-number">01</span><div className="step-icon"><Send size={21} /></div><h3>Başvurunu gönder</h3><p>Atölye bilgilerini ve bölgeni yaz, birkaç dakikada başvuru formunu doldur.</p><span className="step-connector" /></article>
          <article className="step-card"><span className="step-number">02</span><div className="step-icon"><BadgeCheck size={21} /></div><h3>Onayını bekle</h3><p>Ekibimiz başvurunu inceler. Onaylanınca bu sayfadan giriş yapabilirsin.</p><span className="step-connector" /></article>
          <article className="step-card"><span className="step-number">03</span><div className="step-icon"><Wrench size={21} /></div><h3>Teklifleri yönet</h3><p>Sana gelen talepleri panelinden gör, teklif ver ve işin durumunu güncelle.</p></article>
        </div>
      </section>

      <section className="trust-strip" id="avantajlar">
        <div className="trust-item"><MapPin size={20} /><span><b>Bölgene uygun işler</b><small>İl ve ilçene göre eşleştirme</small></span></div>
        <div className="trust-item"><Banknote size={20} /><span><b>Şeffaf fiyat</b><small>Teklif ve fatura tek yerden takip edilir</small></span></div>
        <div className="trust-item"><ShieldCheck size={20} /><span><b>Kontrollü süreç</b><small>Her iş ekip gözetiminde ilerler</small></span></div>
      </section>

      <footer className="landing-footer"><Link className="landing-brand footer-brand" href="/usta"><Image className="landing-brand-logo" src="/brand/alojetcep-logo.png" alt="AloJetCep" width={280} height={196} /></Link><span>Telefon tamirinde kolay ve şeffaf bir deneyim.</span><span>© 2026 AloJetCep · <Link href="/kvkk">Aydınlatma metni</Link></span></footer>
    </main>
  );
}
