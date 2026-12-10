"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { ArrowLeft, LogOut } from "lucide-react";
import type { AppRole } from "@/types/next-auth";
import PanelSidebar from "../panel-sidebar";

const roleLabel: Record<AppRole, string> = { admin: "Admin", staff: "Görevli", technician: "Usta", courier: "Kurye", customer: "Müşteri" };

function leave(callbackUrl: string) {
  try { window.localStorage.removeItem("alojetcep-request-draft"); } catch { /* ignore */ }
  return signOut({ callbackUrl });
}

export default function AccountClient({ role, name, email }: { role: AppRole; name: string; email: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const newPassword = String(data.get("newPassword") ?? "");
    if (newPassword !== String(data.get("confirmation") ?? "")) { setError("Parola tekrarı eşleşmiyor."); return; }
    setPending(true); setError("");
    try {
      const response = await fetch("/api/me/password", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: String(data.get("currentPassword") ?? ""), newPassword }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Parola değiştirilemedi.");
      // Parola değişince oturum geçersiz olur; yeni parolayla girilir.
      setDone(true);
      await leave("/giris");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Parola değiştirilemedi.");
    } finally {
      setPending(false);
    }
  }

  return <div className="subpage-layout app-shell"><PanelSidebar role={role} name={name} active="account"/><main className="billing-page subpage-main">
    <header className="billing-header"><Link href="/panel"><ArrowLeft size={18}/> Panele dön</Link><span>AloJetCep · Hesabım</span></header>
    <div className="billing-main">
      <div className="billing-title"><span className="request-eyebrow">HESABIM</span><h1>{name}</h1><p>{email} · {roleLabel[role]}</p></div>
      <form className="billing-form" onSubmit={submit}>
        <div className="billing-form-heading"><div><h2>Parolamı değiştir</h2><p>Değiştirince çıkış yapılır; yeni parolanla tekrar girersin.</p></div></div>
        <div className="billing-form-grid">
          <label>Mevcut parola<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128}/></label>
          <label>Yeni parola<input name="newPassword" type="password" autoComplete="new-password" required minLength={6} maxLength={128} placeholder="En az 6 karakter"/></label>
          <label>Yeni parola tekrarı<input name="confirmation" type="password" autoComplete="new-password" required minLength={6} maxLength={128}/></label>
        </div>
        <button className="button button-primary" disabled={pending}>{pending ? "Kaydediliyor…" : "Parolayı değiştir"}</button>
      </form>
      {error && <p className="billing-notice" role="alert">{error}</p>}
      {done && <p className="billing-notice" role="status">Parolan değişti, giriş sayfasına yönlendiriliyorsun.</p>}
      <button className="button button-secondary account-logout" onClick={() => void leave("/giris")}><LogOut size={16}/> Çıkış yap</button>
    </div>
  </main></div>;
}
