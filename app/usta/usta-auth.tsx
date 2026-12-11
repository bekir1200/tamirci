"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, Send } from "lucide-react";
import { signInWithCredentials } from "@/app/giris/actions";
import { provinces } from "@/lib/provinces";

const messages: Record<string, string> = {
  CredentialsSignin: "E-posta veya parola hatalı.",
  RateLimited: "Çok fazla deneme yapıldı. Lütfen 15 dakika sonra tekrar dene.",
  WrongHost: "Bu hesap bu adresten giriş yapamaz. Hesabının kendi giriş adresini kullan.",
  ApplicationPending: "Başvurun inceleniyor. Onaylandığında bu adresten giriş yapabilirsin.",
  EmailNotVerified: "Hesabını henüz doğrulamadın. E-postana gelen bağlantıyı aç.",
  MissingCSRF: "Giriş güvenlik doğrulaması yenilenemedi. Sayfayı yenileyip tekrar dene.",
  Default: "İşlem tamamlanamadı. Bilgilerini kontrol edip tekrar dene.",
};

function redirectTarget() {
  const candidate = new URLSearchParams(window.location.search).get("next");
  return candidate?.startsWith("/") && !candidate.startsWith("//") ? candidate : "/panel";
}

export default function UstaAuth({ initialMode }: { initialMode: "login" | "apply" }) {
  const [mode, setMode] = useState(initialMode);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");

  function switchMode(next: "login" | "apply") {
    setMode(next);
    setMessage("");
    setDone("");
  }

  async function submit(formData: FormData) {
    setPending(true);
    setMessage("");
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    try {
      if (mode === "login") {
        const result = await signInWithCredentials({ email, password, redirectTo: redirectTarget() });
        if (!result.ok) setMessage(messages[result.error] ?? messages.Default);
        else window.location.assign(result.redirectTo);
        return;
      }
      if (password !== String(formData.get("passwordConfirmation") ?? "")) {
        setMessage("Parola tekrarı eşleşmiyor.");
        return;
      }
      const response = await fetch("/api/usta-basvuru", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(formData.get("name") ?? ""), email, password,
          shopName: String(formData.get("shopName") ?? ""), shopPhone: String(formData.get("shopPhone") ?? ""),
          city: String(formData.get("city") ?? ""), district: String(formData.get("district") ?? ""),
          shopAddress: String(formData.get("shopAddress") ?? ""), consent: formData.get("consent") === "on",
        }),
      });
      const result = (await response.json()) as { error?: string; verificationRequired?: boolean };
      if (!response.ok) { setMessage(result.error ?? messages.Default); return; }
      setDone(result.verificationRequired
        ? "Başvurun alındı. E-postana doğrulama bağlantısı gönderdik; bağlantıyı aç. Ekibimiz başvurunu inceleyip seninle iletişime geçecek."
        : "Başvurun alındı. Ekibimiz inceleyip onayladığında bu sayfadan giriş yapabilirsin.");
    } catch {
      setMessage("Sunucuya ulaşılamadı. Biraz sonra tekrar dene.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="login-card usta-card" id="giris" aria-labelledby="usta-card-title">
      <div className="usta-tabs" role="tablist" aria-label="Usta işlemi">
        <button type="button" role="tab" aria-selected={mode === "apply"} className={mode === "apply" ? "active" : ""} onClick={() => switchMode("apply")}>Usta başvurusu</button>
        <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => switchMode("login")}>Giriş yap</button>
      </div>
      <h2 id="usta-card-title" className="usta-card-title">{mode === "apply" ? "Ustalar ağımıza katıl." : "Tekrar hoş geldin."}</h2>
      <p className="login-intro">{mode === "apply" ? "Bilgilerini bırak, ekibimiz başvurunu inceleyip seninle iletişime geçsin." : "Usta hesabınla panele giriş yap."}</p>

      {done ? <p className="credentials-success" role="status">{done}</p> : (
        <form className="credentials-form" onSubmit={(event) => { event.preventDefault(); void submit(new FormData(event.currentTarget)); }} key={mode}>
          {mode === "apply" && <>
            <label className="credentials-field"><span>Ad soyad</span><input name="name" type="text" autoComplete="name" placeholder="Adınız Soyadınız" required minLength={2} maxLength={80} /></label>
            <label className="credentials-field"><span>Atölye adı</span><input name="shopName" type="text" autoComplete="organization" placeholder="Atölyenin adı" required minLength={2} maxLength={120} /></label>
            <label className="credentials-field"><span>Atölye telefonu</span><input name="shopPhone" type="tel" autoComplete="tel" inputMode="tel" placeholder="05xx xxx xx xx" pattern="[+]?[0-9 ()\-]{10,20}" title="Geçerli bir telefon numarası gir." required /></label>
            <div className="usta-row">
              <label className="credentials-field"><span>İl</span><select name="city" defaultValue="" required><option value="" disabled>İl seç</option>{provinces.map((province) => <option key={province}>{province}</option>)}</select></label>
              <label className="credentials-field"><span>İlçe</span><input name="district" type="text" placeholder="İlçe" required minLength={2} maxLength={50} /></label>
            </div>
            <label className="credentials-field"><span>Atölye açık adresi</span><textarea name="shopAddress" autoComplete="street-address" placeholder="Mahalle, sokak, bina no (kurye cihazı buradan alıp getirecek)" rows={2} required minLength={10} maxLength={300} /></label>
          </>}
          <label className="credentials-field"><span>E-posta</span><input name="email" type="email" autoComplete="email" placeholder="ornek@eposta.com" required maxLength={254} /></label>
          <label className="credentials-field"><span>Parola</span><input name="password" type="password" autoComplete={mode === "apply" ? "new-password" : "current-password"} placeholder={mode === "apply" ? "En az 6 karakter" : "Parolanız"} required minLength={mode === "apply" ? 6 : 1} maxLength={128} /></label>
          {mode === "login" && <Link className="credentials-forgot" href="/parola-sifirla">Parolanı mı unuttun?</Link>}
          {mode === "apply" && <>
            <label className="credentials-field"><span>Parola tekrarı</span><input name="passwordConfirmation" type="password" autoComplete="new-password" placeholder="Parolanızı yeniden yazın" required minLength={6} maxLength={128} /></label>
            <label className="request-consent"><input type="checkbox" name="consent" required /><span>Başvurum hakkında benimle iletişime geçilmesini kabul ediyorum. <Link href="/kvkk">Aydınlatma metni</Link></span></label>
          </>}
          {message && <p className="credentials-message" role="alert">{message}</p>}
          <button className="credentials-submit" type="submit" disabled={pending}>
            {pending ? <LoaderCircle className="credentials-spinner" size={20} /> : mode === "apply" ? <Send size={19} /> : <ArrowRight size={19} />}
            {pending ? "İşleniyor…" : mode === "apply" ? "Başvuruyu gönder" : "Giriş yap"}
          </button>
        </form>
      )}
    </section>
  );
}
