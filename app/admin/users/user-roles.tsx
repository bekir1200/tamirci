"use client";

import { useState } from "react";
import { Copy, KeyRound, LoaderCircle, Lock, Save, Search, Shield, Trash2, Unlock } from "lucide-react";

type UserRow = {
  id: string; name: string; email: string; role: string; shopName: string; city: string;
  district: string; shopAddress: string; shopPhone: string; specialties: string[]; available: boolean; isActive: boolean; pending: boolean;
};

const roles = [
  ["customer", "Müşteri"], ["staff", "Görevli"], ["admin", "Admin"],
  ["technician", "Usta"], ["courier", "Kurye"],
];

export default function UserRoles({ initialUsers, adminId }: { initialUsers: UserRow[]; adminId: string }) {
  const [users, setUsers] = useState(initialUsers);
  const [specialtyDrafts, setSpecialtyDrafts] = useState<Record<string, string>>(() => Object.fromEntries(initialUsers.map((user) => [user.id, user.specialties.join(", ")])));
  const [savingId, setSavingId] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [resetLink, setResetLink] = useState<{ userId: string; link: string } | null>(null);
  const needle = search.trim().toLocaleLowerCase("tr-TR");
  const visible = users.filter((user) => (!roleFilter || user.role === roleFilter) && `${user.name} ${user.email} ${user.shopName}`.toLocaleLowerCase("tr-TR").includes(needle));

  async function send(url: string, method: string, body?: unknown) {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const result = await response.json() as { error?: string; link?: string };
    if (!response.ok) throw new Error(result.error ?? "İşlem tamamlanamadı.");
    return result;
  }

  async function run(userId: string, action: () => Promise<void>) {
    setSavingId(userId);
    setNotice("");
    try { await action(); }
    catch (error) { setNotice(error instanceof Error ? error.message : "İşlem tamamlanamadı."); }
    finally { setSavingId(""); }
  }

  function toggleActive(user: UserRow) {
    if (user.isActive && !window.confirm(`${user.name} hesabı kapatılsın mı? Giriş yapamayacak.`)) return;
    void run(user.id, async () => {
      await send(`/api/admin/users/${user.id}`, "PATCH", { isActive: !user.isActive });
      update(user.id, { isActive: !user.isActive, pending: false });
      setNotice(user.pending ? `${user.name} onaylandı, artık giriş yapabilir.` : `${user.name} hesabı ${user.isActive ? "kapatıldı" : "açıldı"}.`);
    });
  }

  function remove(user: UserRow) {
    if (!window.confirm(`${user.name} (${user.email}) kalıcı olarak silinsin mi? Bu geri alınamaz.`)) return;
    void run(user.id, async () => {
      await send(`/api/admin/users/${user.id}`, "DELETE");
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setNotice(`${user.name} silindi.`);
    });
  }

  function createResetLink(user: UserRow) {
    void run(user.id, async () => {
      const result = await send(`/api/admin/users/${user.id}/reset-link`, "POST");
      setResetLink({ userId: user.id, link: result.link ?? "" });
    });
  }

  async function save(user: UserRow) {
    setSavingId(user.id);
    setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, role: user.role, profile: {
          shopName: user.shopName, shopAddress: user.shopAddress, shopPhone: user.shopPhone, city: user.city, district: user.district, specialties: (specialtyDrafts[user.id] ?? "").split(",").map((item) => item.trim()).filter(Boolean).slice(0, 20),
        } }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Değişiklik kaydedilemedi.");
      setNotice(`${user.name} için rol ve profil kaydedildi.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Değişiklik kaydedilemedi.");
    } finally {
      setSavingId("");
    }
  }

  function update(userId: string, changes: Partial<UserRow>) {
    setUsers((current) => current.map((user) => user.id === userId ? { ...user, ...changes } : user));
  }

  return (
    <div className="admin-user-list">
      <div className="admin-user-list-heading"><div><strong>{visible.length === users.length ? `${users.length} kullanıcı` : `${visible.length} / ${users.length} kullanıcı`}</strong><span>Yeni kayıtlar varsayılan olarak müşteri rolüyle açılır.</span></div><Shield size={20}/></div>
      <div className="operations-toolbar">
        <label><Search size={18}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ad, e-posta veya atölye ara" aria-label="Kullanıcı ara"/></label>
        <select className="toolbar-select" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Role göre filtrele"><option value="">Tüm roller</option>{roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      </div>
      {notice && <p className="admin-users-notice" role="status">{notice}</p>}
      {visible.length === 0 ? <div className="admin-users-empty">Eşleşen kullanıcı yok.</div> : visible.map((user) => (
        <article className="admin-user-card" key={user.id}>
          <div className="admin-user-summary"><span className="admin-user-avatar">{user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toLocaleUpperCase("tr-TR")}</span><div><strong>{user.name}</strong><span>{user.email}</span></div><span className={`admin-user-state ${user.isActive ? "active" : "inactive"}`}>{user.isActive ? "Aktif" : user.pending ? "Başvuru bekliyor" : "Kapalı"}</span></div>
          <div className="admin-user-fields">
            <label>Rol<select value={user.role} onChange={(event) => update(user.id, { role: event.target.value })}>{roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            {user.role === "technician" && <>
              <label>Atölye adı<input value={user.shopName} maxLength={120} onChange={(event) => update(user.id, { shopName: event.target.value })} placeholder="Atölye adı"/></label>
              <label>Atölye telefonu<input type="tel" value={user.shopPhone} maxLength={20} onChange={(event) => update(user.id, { shopPhone: event.target.value })} placeholder="Telefon numarası"/></label>
              <label>Atölye adresi<input value={user.shopAddress} maxLength={300} onChange={(event) => update(user.id, { shopAddress: event.target.value })} placeholder="Açık adres"/></label>
              <label>Şehir<input value={user.city} maxLength={50} onChange={(event) => update(user.id, { city: event.target.value })} placeholder="İl"/></label>
              <label>İlçe<input value={user.district} maxLength={50} onChange={(event) => update(user.id, { district: event.target.value })} placeholder="İlçe"/></label>
              <label className="admin-user-specialties">Uzmanlıklar<input value={specialtyDrafts[user.id] ?? ""} maxLength={240} onChange={(event) => setSpecialtyDrafts((current) => ({ ...current, [user.id]: event.target.value }))} placeholder="Ekran, iPhone, Samsung"/></label>
            </>}
          </div>
          {user.id !== adminId && <div className="admin-user-manage">
            <button className="button button-secondary" onClick={() => createResetLink(user)} disabled={Boolean(savingId) || !user.isActive}><KeyRound size={15}/> Parola bağlantısı</button>
            <button className="button button-secondary" onClick={() => toggleActive(user)} disabled={Boolean(savingId)}>{user.isActive ? <><Lock size={15}/> Hesabı kapat</> : user.pending ? <><Unlock size={15}/> Başvuruyu onayla</> : <><Unlock size={15}/> Hesabı aç</>}</button>
            <button className="button button-danger-outline" onClick={() => remove(user)} disabled={Boolean(savingId)}><Trash2 size={15}/> Sil</button>
          </div>}
          {resetLink?.userId === user.id && <div className="admin-user-reset" role="status">
            <span>Bu bağlantıyı yalnızca {user.name} ile paylaş. 1 saat geçerli, tek kullanımlık.</span>
            <div><input readOnly value={resetLink.link} aria-label="Parola sıfırlama bağlantısı" onFocus={(event) => event.currentTarget.select()}/><button className="button button-secondary" onClick={() => void navigator.clipboard.writeText(resetLink.link).then(() => setNotice("Bağlantı kopyalandı."))}><Copy size={15}/> Kopyala</button></div>
          </div>}
          <div className="admin-user-actions"><small>{user.id === adminId ? "Yönetici hesabın" : "Değişiklikler kaydedildiğinde uygulanır"}</small><button className="button button-primary" onClick={() => void save(user)} disabled={Boolean(savingId)}>{savingId === user.id ? <LoaderCircle className="credentials-spinner" size={17}/> : <><Save size={16}/> Kaydet</>}</button></div>
        </article>
      ))}
    </div>
  );
}
