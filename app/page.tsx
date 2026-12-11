import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownRight, ArrowRight, BatteryCharging, Check, CheckCircle2,
  ChevronRight, Clock3, MapPin, ShieldCheck, Smartphone, Sparkles, Wrench,
} from "lucide-react";
import { getSettings } from "@/lib/settings";

// Sayfa önbellekten sunulur; ayar kaydedilince hemen, ayrıca dakikada bir yenilenir.
export const revalidate = 60;

export async function generateMetadata() {
  const { seo_title: title, seo_description: description } = await getSettings();
  return {
    title,
    description,
    openGraph: { title, description, type: "website", locale: "tr_TR", siteName: "AloJetCep", images: [{ url: "/brand/alojetcep-logo.png" }] },
    twitter: { card: "summary", title, description },
  };
}

export default async function LandingPage() {
  const settings = await getSettings();
  const phone = settings.business_phone;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "AloJetCep",
    description: settings.seo_description,
    ...(phone ? { telephone: phone } : {}),
  };
  const services = [Smartphone, BatteryCharging, Wrench].map((icon, index) => ({
    icon,
    title: settings[`home_service${index + 1}_title`],
    detail: settings[`home_service${index + 1}_detail`],
  }));

  return (
    <main className="landing-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <header className="landing-header">
        <Link className="landing-brand" href="/" aria-label="AloJetCep ana sayfa">
          <Image className="landing-brand-logo" src="/brand/alojetcep-logo.png" alt="AloJetCep" width={280} height={196} priority />
        </Link>
        <nav className="landing-nav" aria-label="Ana menü">
          <a href="#nasil-calisir">Nasıl çalışır?</a>
          <a href="#hizmetler">Hizmetler</a>
          <a href="#guven">Güvenli tamir</a>
          <Link href="/usta">Usta musun?</Link>
        </nav>
        <Link className="landing-login" href="/giris">Giriş yap <ArrowRight size={16} /></Link>
      </header>

      <section className="landing-hero">
        <div className="hero-copy">
          <div className="hero-eyebrow"><span className="eyebrow-spark"><Sparkles size={14} /></span> {settings.home_eyebrow}</div>
          <h1>{settings.home_title}<br /><span>{settings.home_title_accent}</span></h1>
          <p className="hero-description">{settings.home_description}</p>
          <div className="hero-actions">
            <Link className="button-primary" href="/talep">Tamir talebi oluştur <ArrowRight size={17} /></Link>
            <a className="button-secondary" href="#hizmetler">Hizmetleri gör <ArrowDownRight size={17} /></a>
          </div>
          <div className="hero-assurance"><div className="assurance-avatars"><span><Smartphone size={12} /></span><span><Wrench size={12} /></span><span><Check size={12} /></span></div><p><strong>Her adımda kontrol sende</strong><br />Talebin ve cihazın takip edilebilir.</p></div>
        </div>

        <div className="hero-visual" aria-label="Cep telefonu tamir sürecinin temsili görünümü">
          <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
          <div className="visual-glow" />
          <div className="phone-illustration">
            <div className="phone-camera" />
            <div className="phone-screen">
              <div className="phone-status"><span>9:41</span><span>•••</span></div>
              <div className="phone-check"><Check size={25} strokeWidth={2.3} /></div>
              <span className="phone-label">TAMİR SÜRECİ</span>
              <strong>Cihazın güvende</strong>
              <div className="phone-progress"><i /><i /><i /><i /></div>
              <div className="phone-stage"><span className="stage-dot" /><div><b>Usta inceliyor</b><small>Güncel durum</small></div><ChevronRight size={15} /></div>
            </div>
          </div>
          <div className="floating-card floating-status"><span className="float-icon green"><CheckCircle2 size={17} /></span><div><b>Kontrollü yönlendirme</b><small>Her talep ekip tarafından incelenir</small></div></div>
          <div className="floating-card floating-location"><span className="float-icon cream"><MapPin size={17} /></span><div><b>Yakınındaki ustalar</b><small>İhtiyacına uygun seçenekler</small></div></div>
          <div className="visual-caption"><span className="caption-line" /> GÜVENİLİR TAMİR, ŞEFFAF SÜREÇ</div>
        </div>
      </section>

      <section className="trust-strip" id="guven">
        <div className="trust-item"><ShieldCheck size={20} /><span><b>Kontrollü yönlendirme</b><small>Teklifler görevli onayıyla gönderilir</small></span></div>
        <div className="trust-item"><MapPin size={20} /><span><b>Sana yakın ustalar</b><small>Bölgen ve cihazına göre değerlendirme</small></span></div>
        <div className="trust-item"><Clock3 size={20} /><span><b>Durum takibi</b><small>Cihazının hangi aşamada olduğunu gör</small></span></div>
      </section>

      <section className="how-section" id="nasil-calisir">
        <div className="section-heading"><span className="section-kicker">BASİT VE ANLAŞILIR</span><h2>Üç adımda tamir süreci</h2><p>Talebinden teslimata kadar ne olacağını baştan bil.</p></div>
        <div className="steps-grid">
          <article className="step-card"><span className="step-number">01</span><div className="step-icon"><Smartphone size={21} /></div><h3>Arızanı anlat</h3><p>Cihazını, yaşadığın sorunu ve bulunduğun bölgeyi paylaş.</p><span className="step-connector" /></article>
          <article className="step-card"><span className="step-number">02</span><div className="step-icon"><Wrench size={21} /></div><h3>Ustaya yönlendirilelim</h3><p>Ekibimiz talebini incelesin ve uygun ustaya teklif göndersin.</p><span className="step-connector" /></article>
          <article className="step-card"><span className="step-number">03</span><div className="step-icon"><CheckCircle2 size={21} /></div><h3>Süreci takip et</h3><p>Teklif ve cihaz durumunu tek bir yerden kolayca takip et.</p></article>
        </div>
      </section>

      <section className="services-section" id="hizmetler">
        <div className="services-heading"><div><span className="section-kicker">YANINDAYIZ</span><h2>Telefonun için doğru çözüm</h2><p>Günlük hayatta en sık karşılaşılan arızalarda destek al.</p></div><a href="#nasil-calisir">Süreci öğren <ArrowRight size={15} /></a></div>
        <div className="services-grid">{services.map(({ icon: Icon, title, detail }, index) => <article className="service-card" key={index}><div className="service-icon"><Icon size={21} /></div><div><h3>{title}</h3><p>{detail}</p></div><ChevronRight size={17} className="service-arrow" /></article>)}</div>
      </section>

      <section className="landing-cta"><div><span className="section-kicker">ALOJETCEP YANINDA</span><h2>{settings.home_cta_title}</h2><p>{settings.home_cta_text}</p></div><Link href="/talep" className="button-light">Ücretsiz talep oluştur <ArrowRight size={17} /></Link><div className="cta-decoration" /></section>

      {phone && <a className="landing-contact" href={`tel:${phone}`}>{phone}</a>}
      <footer className="landing-footer"><Link className="landing-brand footer-brand" href="/"><Image className="landing-brand-logo" src="/brand/alojetcep-logo.png" alt="AloJetCep" width={280} height={196} /></Link><span>{settings.home_footer}</span><span>© 2026 AloJetCep · <Link href="/kvkk">Aydınlatma metni</Link></span></footer>
    </main>
  );
}
