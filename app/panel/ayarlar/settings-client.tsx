"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { settingGroups, type SettingGroup } from "@/lib/settings-fields";
import PanelSidebar from "../panel-sidebar";

type State = Record<string, { value: string; set: boolean; source: "panel" | "server" | "default" }>;

async function send(url: string, method: string, body: unknown) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(result.error ?? "İşlem tamamlanamadı.");
}

export default function SettingsClient({ name, email, settings }: { name: string; email: string; settings: State }) {
  // Giriş sağlayıcısının konsoluna yazılacak dönüş adresi, sitenin açık olduğu adresten üretilir.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  return <div className="subpage-layout app-shell"><PanelSidebar role="admin" name={name} active="settings"/><main className="billing-page subpage-main">
    <header className="billing-header"><Link href="/panel"><ArrowLeft size={18}/> Panele dön</Link><span>AloJetCep · Ayarlar</span></header>
    <div className="billing-main">
      <div className="billing-title"><span className="request-eyebrow">YÖNETİM</span><h1>Site ayarları</h1><p>Siteyi ve bağlantı anahtarlarını buradan düzenle.</p></div>
      <nav className="settings-tabs" aria-label="Ayar bölümleri">{settingGroups.map((group) => <a key={group.id} href={`#${group.id}`}>{group.title}</a>)}</nav>
      {settingGroups.map((group) => <GroupForm key={group.id} group={group} settings={settings} adminEmail={email} note={
        group.id === "google" && origin ? `Google Cloud'da yönlendirme adresi: ${origin}/api/auth/callback/google`
          : group.id === "microsoft" && origin ? `Azure'da yönlendirme adresi: ${origin}/api/auth/callback/microsoft-entra-id` : ""
      }/>)}
    </div>
  </main></div>;
}

function GroupForm({ group, settings, adminEmail, note }: { group: SettingGroup; settings: State; adminEmail: string; note: string }) {
  const router = useRouter();
  // Gizli alanlar boş başlar; yalnızca yeni bir şey yazılırsa gönderilir.
  const initial = () => Object.fromEntries(group.fields.map((field) => [field.key, settings[field.key].value]));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [saved, setSaved] = useState<Record<string, string>>(initial);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [testTo, setTestTo] = useState(group.test === "email" ? adminEmail : "");
  const changed = Object.fromEntries(group.fields.filter((field) => values[field.key] !== saved[field.key]).map((field) => [field.key, values[field.key]]));
  const dirty = Object.keys(changed).length > 0;

  async function run(action: () => Promise<void>, success: string) {
    setPending(true); setMessage(null);
    try {
      await action();
      setMessage({ text: success, error: false });
    } catch (cause) {
      setMessage({ text: cause instanceof Error ? cause.message : "İşlem tamamlanamadı.", error: true });
    } finally {
      setPending(false);
    }
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      await send("/api/admin/settings", "PATCH", { values: changed });
      const next = { ...values };
      for (const field of group.fields) if (field.secret) next[field.key] = "";
      setValues(next); setSaved(next);
      router.refresh();
    }, "Kaydedildi.");
  }

  function remove(key: string) {
    if (!window.confirm("Kayıtlı anahtar silinsin mi?")) return;
    void run(async () => { await send("/api/admin/settings", "PATCH", { values: { [key]: null } }); router.refresh(); }, "Anahtar silindi.");
  }

  return <form id={group.id} className="billing-form settings-form" onSubmit={save}>
    <div className="billing-form-heading"><div><h2>{group.title}</h2><p>{group.description}</p></div></div>
    {note && <p className="settings-note">{note}</p>}
    <div className="settings-grid">{group.fields.map((field) => {
      const state = settings[field.key];
      const props = {
        id: `setting-${field.key}`, value: values[field.key], maxLength: field.max ?? 500,
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((current) => ({ ...current, [field.key]: event.target.value })),
      };
      return <div className={`settings-field ${field.multiline ? "settings-wide" : ""}`} key={field.key}>
        <label htmlFor={props.id}>{field.label}</label>
        {field.multiline ? <textarea {...props} rows={3}/>
          : <input {...props} type={field.secret ? "password" : "text"} autoComplete={field.secret ? "new-password" : "off"} placeholder={field.secret && state.set ? "Kayıtlı (değiştirmek için yenisini yaz)" : ""}/>}
        {field.hint && <small>{field.hint}</small>}
        {field.secret && state.source === "server" && <small>Sunucu ayarından geliyor.</small>}
        {field.secret && state.source === "panel" && <button type="button" className="settings-remove" disabled={pending} onClick={() => remove(field.key)}>Kayıtlı anahtarı sil</button>}
      </div>;
    })}</div>
    <div className="settings-actions"><button className="button button-primary" disabled={pending || !dirty}>{pending ? "Bekle…" : "Kaydet"}</button></div>
    {group.test && <div className="settings-test">
      <input aria-label={group.test === "sms" ? "Deneme SMS numarası" : "Deneme e-posta adresi"} value={testTo} onChange={(event) => setTestTo(event.target.value)} placeholder={group.test === "sms" ? "05XX XXX XX XX" : "e-posta adresi"}/>
      <button type="button" className="button button-secondary" disabled={pending || dirty || !testTo.trim()} onClick={() => void run(() => send("/api/admin/settings/test", "POST", { channel: group.test, to: testTo }), "Deneme mesajı gönderildi.")}>{group.test === "sms" ? "Deneme SMS'i gönder" : "Deneme e-postası gönder"}</button>
    </div>}
    {message && <p className="billing-notice" role={message.error ? "alert" : "status"}>{message.text}</p>}
  </form>;
}
