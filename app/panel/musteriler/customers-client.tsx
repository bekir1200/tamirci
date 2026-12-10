"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Phone, Search, UserRound } from "lucide-react";
import type { AppRole } from "@/types/next-auth";
import PanelSidebar from "../panel-sidebar";
import { formatMoney } from "../panel-data";

export type Customer = {
  key: string; name: string; email: string; phones: string[]; hasAccount: boolean;
  requests: { id: string; reference: string; device: string; issue: string; status: string; createdAt: string; price: number | null }[];
};

const statusLabels: Record<string, string> = { new: "Yeni talep", reviewing: "Usta aranıyor", offered: "Teklif gönderildi", assigned: "Ustaya atandı", diagnosing: "Teşhis yapılıyor", quote_review: "Görevli onayında", approved: "Müşteri onayladı", in_repair: "Tamir sürüyor", waiting_customer: "Müşteri onayı bekliyor", waiting_parts: "Parça bekliyor", ready_for_delivery: "Teslimata hazır", with_courier: "Kuryede", completed: "Tamamlandı", cancelled: "İptal edildi" };
const date = (value: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "Europe/Istanbul" }).format(new Date(value));

export default function CustomersClient({ role, name, customers }: { role: AppRole; name: string; customers: Customer[] }) {
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState("");
  const needle = search.trim().toLocaleLowerCase("tr-TR");
  // Telefon boşluklu, parantezli ya da başında 0 ile yazılsa da bulunur.
  const digits = /^[\d\s()+-]+$/.test(needle) ? needle.replace(/\D/g, "").replace(/^(90|0)/, "") : "";
  const filtered = customers.filter((customer) => !needle
    || (digits.length >= 3 && customer.phones.some((phone) => phone.replace(/\D/g, "").includes(digits)))
    || `${customer.name} ${customer.email} ${customer.requests.map((item) => `${item.reference} ${item.device}`).join(" ")}`.toLocaleLowerCase("tr-TR").includes(needle));
  const selected = filtered.find((customer) => customer.key === selectedKey) ?? filtered[0];

  return <div className="subpage-layout app-shell"><PanelSidebar role={role} name={name} active="customers"/><main className="operations-page subpage-main">
    <header className="operations-header"><Link href="/panel"><ArrowLeft size={18}/> Panele dön</Link><span>AloJetCep · {role === "admin" ? "Admin" : "Görevli"}</span></header>
    <div className="operations-main">
      <div className="operations-title"><div><span className="request-eyebrow">MÜŞTERİLER</span><h1>Müşteri ara</h1><p>İsim, telefon veya e-postayla bul; geçmiş tamirlerini gör.</p></div></div>
      <div className="operations-toolbar"><label><Search size={18}/><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="İsim, telefon, e-posta veya talep no" aria-label="Müşteri ara"/></label><span>{filtered.length} müşteri</span></div>
      {!selected ? <div className="operations-empty">{customers.length ? "Eşleşen müşteri bulunamadı." : "Henüz müşteri yok."}</div> : <div className="operations-grid">
        <section className="operations-list" aria-label="Müşteriler">{filtered.map((customer) => <button key={customer.key} className={`operations-row ${selected.key === customer.key ? "is-selected" : ""}`} onClick={() => setSelectedKey(customer.key)} aria-pressed={selected.key === customer.key}><span className="operations-row-icon"><UserRound size={19}/></span><span className="operations-row-copy"><strong>{customer.name}</strong><span>{customer.phones[0] ?? customer.email}</span><small>{customer.requests.length ? `Son talep ${date(customer.requests[0].createdAt)}` : "Henüz talebi yok"}</small></span><span className="operations-pill">{customer.requests.length} talep</span></button>)}</section>
        <section className="operations-detail">
          <div className="operations-detail-heading"><div><span className="request-eyebrow">{selected.hasAccount ? "KAYITLI MÜŞTERİ" : "HESABI YOK"}</span><h2>{selected.name}</h2></div></div>
          <div className="operations-facts">
            <p><strong>Telefon</strong>{selected.phones.length ? selected.phones.map((phone) => <a key={phone} href={`tel:${phone.replace(/[^+\d]/g, "")}`}><Phone size={14}/>{phone}</a>) : <span>Belirtilmemiş</span>}</p>
            <p><strong>E-posta</strong><span>{selected.email || "Belirtilmemiş"}</span></p>
          </div>
          <div className="operations-history"><h3>Tamir geçmişi</h3>{selected.requests.length ? selected.requests.map((item) => <div key={item.id}><span>{item.reference} · {item.device} · {item.issue}</span><strong>{statusLabels[item.status] ?? item.status}</strong><small>{date(item.createdAt)}{item.price !== null ? ` · ${formatMoney(item.price)}` : ""}</small></div>) : <p>Bu müşterinin henüz talebi yok.</p>}</div>
        </section>
      </div>}
    </div>
  </main></div>;
}
