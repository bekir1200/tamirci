"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

// Konum paylaşımı kurye düğmeye basınca başlar ve yalnızca bu sayfa açıkken sürer.
export default function LocationShare({ userKey }: { userKey: string }) {
  const storageKey = `alojetcep-konum:${userKey}`;
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState("");
  const position = useRef<GeolocationPosition | null>(null);

  // Sayfa yenilenirse aynı sekmede paylaşım devam eder.
  useEffect(() => {
    try { if (window.sessionStorage.getItem(storageKey) === "1") setSharing(true); } catch { /* ignore */ }
  }, [storageKey]);

  useEffect(() => {
    if (!sharing) return;
    let active = true;
    let lastSent = 0;
    async function send() {
      const current = position.current;
      if (!active || !current) return;
      lastSent = Date.now();
      try {
        const response = await fetch("/api/couriers/location", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latitude: current.coords.latitude, longitude: current.coords.longitude, accuracy: current.coords.accuracy }) });
        if (active) setMessage(response.ok ? "Konumun ekiple paylaşılıyor. Bu sayfayı açık tut." : "Konum gönderilemedi, tekrar denenecek.");
      } catch {
        if (active) setMessage("İnternet bağlantısı yok, tekrar denenecek.");
      }
    }
    const watch = navigator.geolocation.watchPosition(
      (next) => { position.current = next; if (Date.now() - lastSent > 10_000) void send(); },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setSharing(false);
          setMessage("Konum izni verilmedi. Tarayıcı ayarlarından bu site için konuma izin ver.");
        } else setMessage("Konum alınamıyor. Telefonun konum özelliği açık mı?");
      },
      { enableHighAccuracy: true, maximumAge: 10_000 },
    );
    // Kurye hareketsizken de haritada güncel görünsün.
    const timer = window.setInterval(() => void send(), 30_000);
    return () => { active = false; navigator.geolocation.clearWatch(watch); window.clearInterval(timer); };
  }, [sharing]);

  function toggle() {
    if (!sharing && !("geolocation" in navigator)) { setMessage("Bu cihaz konum paylaşımını desteklemiyor."); return; }
    const next = !sharing;
    setSharing(next);
    setMessage(next ? "Konum alınıyor…" : "Konum paylaşımı kapatıldı.");
    try { window.sessionStorage.setItem(storageKey, next ? "1" : "0"); } catch { /* ignore */ }
    if (!next) {
      position.current = null;
      void fetch("/api/couriers/location", { method: "DELETE" }).catch(() => setMessage("Paylaşım durdu ama son konum silinemedi."));
    }
  }

  return <section className="panel location-share">
    <div><strong><MapPin size={17}/> Canlı konum</strong><span role="status">{message || "Açarsan görevli ekip seni haritada görür."}</span></div>
    <button className={`button ${sharing ? "button-secondary" : "button-primary"}`} aria-pressed={sharing} onClick={toggle}>{sharing ? "Paylaşımı durdur" : "Konumumu paylaş"}</button>
  </section>;
}
