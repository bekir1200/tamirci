import { NextRequest, NextResponse } from "next/server";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const base = "https://gettechapi.github.io/TechAPI/v1/smartphones";
type IndexEntry = { slug: string; name: string };
let indexCache: { entries: unknown[]; expiresAt: number } | undefined;

// Katalog adlarında donanım kodu, ağ ve hafıza bilgisi var: "Apple iPhone 16 5G A3286 … 128GB (Apple iPhone 17,3)".
// Temizlenmezse "iPhone 17" araması koddan eşleşip iPhone 16 getirir.
function modelName(raw: string, brand: string) {
  const name = raw
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s+(?:[345]G|TD-LTE|LTE|Dual|Global|UW|1st gen|A\d{4}|\d+\s?[GT]B)\b.*$/i, "")
    .trim();
  const short = name.toLocaleLowerCase("en-US").startsWith(`${brand} `) ? name.slice(brand.length + 1) : name;
  // Samsung'da başa model kodu gelebiliyor: "SM-S931B Galaxy S25".
  return short.replace(/^SM-\S+\s+(?=Galaxy)/i, "");
}

export async function GET(request: NextRequest) {
  const brand = (request.nextUrl.searchParams.get("brand") ?? "").trim();
  const search = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (brand.length < 2 || brand.length > 50 || search.length < 2 || search.length > 60) return NextResponse.json({ models: [] });
  // Dış kaynağı korumak için IP başına dakikada en fazla 60 arama.
  try {
    if (!(await consumeRateLimit(`phone:${clientIp(request)}`, 60, 1))) {
      return NextResponse.json({ models: [] }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ models: [] }, { status: 503 });
  }
  try {
    if (!indexCache || indexCache.expiresAt <= Date.now()) {
      const response = await fetch(`${base}/index.json`, { cache: "no-store" });
      if (!response.ok) throw new Error("Catalog unavailable");
      const data: unknown = await response.json();
      if (!data || typeof data !== "object" || !Array.isArray((data as { results?: unknown }).results)) throw new Error("Invalid catalog");
      indexCache = { entries: (data as { results: unknown[] }).results, expiresAt: Date.now() + 86400000 };
    }
    const normalizedBrand = brand.toLocaleLowerCase("en-US");
    const needle = search.toLocaleLowerCase("en-US");
    const slugBrand = normalizedBrand.replace(/[^a-z0-9]+/g, "-");
    // Samsung model koduyla arama: "A115F" veya "SM-A115F".
    const code = /^(?:sm-?)?[a-z]\d{3}[a-z0-9]*$/.test(needle) ? needle.replace(/^sm-?/, "") : "";
    // Aynı modelin çok sayıda varyantı tek öneriye iner.
    const unique = new Map<string, IndexEntry>();
    for (const item of indexCache.entries) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Record<string, unknown>;
      if (typeof entry.slug !== "string" || !/^[a-z0-9-]{1,180}$/.test(entry.slug) || typeof entry.name !== "string") continue;
      let name = modelName(entry.name, normalizedBrand);
      const sm = entry.name.match(/\bSM-[A-Z0-9]+/i)?.[0].toUpperCase();
      if (code && sm?.slice(3).toLocaleLowerCase("en-US").startsWith(code)) {
        // Kod öneride görünsün ki müşteri doğru telefonu seçtiğini anlasın: "Galaxy A11 (SM-A115F)".
        name = `${name.replace(/\s*\bSM-\S+/i, "").replace(/\s+20\d\d\b.*$/, "").trim()} (${sm})`;
      } else if (!`${normalizedBrand} ${name.toLocaleLowerCase("en-US")}`.includes(needle)) continue;
      const key = name.toLocaleLowerCase("en-US");
      if (!unique.has(key) || entry.slug.startsWith(`${slugBrand}-`)) unique.set(key, { slug: entry.slug, name });
    }
    const matches = [...unique.values()].sort((a, b) => Number(b.slug.startsWith(`${slugBrand}-`)) - Number(a.slug.startsWith(`${slugBrand}-`)) || a.name.length - b.name.length);
    const entries = await Promise.all(matches.slice(0, 20).map(async (entry) => {
      try {
        const detail = await fetch(`${base}/${entry.slug}/index.json`, { next: { revalidate: 86400 } });
        if (!detail.ok) return null;
        const value: unknown = await detail.json();
        if (!value || typeof value !== "object") return null;
        const item = value as { brand?: { name?: unknown } };
        return typeof item.brand?.name === "string" && item.brand.name.toLocaleLowerCase("en-US") === normalizedBrand ? entry.name : null;
      } catch { return null; }
    }));
    return NextResponse.json({ models: [...new Set(entries.filter((entry): entry is string => Boolean(entry)))].slice(0, 15) });
  } catch {
    return NextResponse.json({ models: [] }, { status: 503 });
  }
}
