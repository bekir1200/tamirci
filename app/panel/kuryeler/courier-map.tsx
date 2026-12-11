"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";

type Location = { id: string; name: string; latitude: number; longitude: number; accuracy: number | null; age_seconds: number };

const ago = (seconds: number) => seconds < 90 ? "şimdi" : seconds < 3600 ? `${Math.round(seconds / 60)} dk önce` : `${Math.round(seconds / 3600)} saat önce`;

export default function CourierMap() {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef<LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [error, setError] = useState("");
  const fitted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    // Leaflet yalnızca tarayıcıda çalışır.
    void import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      map.current = L.map(container.current).setView([39, 35.2], 6);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map.current);
      markers.current = L.layerGroup().addTo(map.current);
      setReady(true);
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/couriers/location", { cache: "no-store" });
        const data = await response.json() as { locations?: Location[]; error?: string };
        if (!response.ok) throw new Error(data.error);
        if (active) { setLocations(data.locations ?? []); setError(""); }
      } catch {
        if (active) setError("Konumlar güncellenemedi.");
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 10_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!ready || !locations) return;
    void import("leaflet").then((L) => {
      const layer = markers.current;
      if (!layer || !map.current) return;
      layer.clearLayers();
      for (const item of locations) {
        const stale = item.age_seconds > 120;
        // İsim HTML olarak yorumlanmasın diye metin düğümü kullanılır.
        const label = document.createElement("span");
        label.textContent = `${item.name} · ${ago(item.age_seconds)}`;
        L.circleMarker([item.latitude, item.longitude], { radius: 10, color: "#fff", weight: 3, fillColor: stale ? "#8a948e" : "#ff3d00", fillOpacity: 1 })
          .bindTooltip(label, { permanent: true, direction: "top", offset: [0, -10] })
          .addTo(layer);
      }
      // Harita yalnızca ilk konumda ortalanır; sonra kullanıcının yakınlaştırması korunur.
      if (!fitted.current && locations.length) {
        fitted.current = true;
        map.current.fitBounds(L.latLngBounds(locations.map((item) => [item.latitude, item.longitude])), { maxZoom: 14, padding: [40, 40] });
      }
    });
  }, [ready, locations]);

  return <section className="courier-map-section">
    <div ref={container} className="courier-map" aria-label="Kurye haritası" />
    <p role="status">{error || (locations === null ? "Konumlar yükleniyor…" : locations.length ? `${locations.length} kurye haritada · 10 saniyede bir güncellenir · gri nokta: 2 dakikadır güncellenmedi` : "Şu anda konum paylaşan kurye yok. Kurye kendi panelinde “Konumumu paylaş” düğmesine basmalı.")}</p>
  </section>;
}
