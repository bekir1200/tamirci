import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { query } from "@/lib/db";
import { settingFields, type SettingValues } from "@/lib/settings-fields";

// auth() her istekte ayarları okuduğu için kısa süreli bellek tutulur. globalThis:
// Next.js bu modülü birden fazla pakete koysa da kayıttan sonra hepsi temizlensin.
const store = globalThis as unknown as { settingsCache?: { rows: Map<string, string>; expires: number } };

function encryptionKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required to store secret settings");
  return createHash("sha256").update(`site-settings:${secret}`).digest();
}

function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
}

// AUTH_SECRET değiştiyse eski değer çözülemez; ayar boş sayılır ve yeniden girilir.
function decrypt(stored: string) {
  try {
    const [iv, tag, data] = stored.split(".").map((part) => Buffer.from(part, "base64"));
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

async function savedRows() {
  if (store.settingsCache && store.settingsCache.expires > Date.now()) return store.settingsCache.rows;
  try {
    const result = await query<{ key: string; value: string }>("SELECT key, value FROM site_settings");
    const rows = new Map(result.rows.map((row) => [row.key, row.value]));
    store.settingsCache = { rows, expires: Date.now() + 15_000 };
    return rows;
  } catch (error) {
    // Veritabanı yoksa (örneğin derleme sırasında) ortam değişkenleri ve varsayılanlar kullanılır.
    console.error("Settings could not be read:", error instanceof Error ? error.message : "Unknown error");
    return store.settingsCache?.rows ?? new Map<string, string>();
  }
}

function resolve(rows: Map<string, string>) {
  const values: SettingValues = {};
  const sources: Record<string, "panel" | "server" | "default"> = {};
  for (const field of settingFields) {
    const stored = rows.get(field.key);
    const saved = stored === undefined ? "" : field.secret ? decrypt(stored) : stored;
    const fromEnv = field.env ? process.env[field.env] ?? "" : "";
    values[field.key] = saved || fromEnv || field.fallback || "";
    sources[field.key] = saved ? "panel" : fromEnv ? "server" : "default";
  }
  return { values, sources };
}

export async function getSettings(): Promise<SettingValues> {
  return resolve(await savedRows()).values;
}

// Admin sayfası için: gizli değerlerin kendisi tarayıcıya gönderilmez.
export async function getSettingsForAdmin() {
  store.settingsCache = undefined;
  const { values, sources } = resolve(await savedRows());
  return Object.fromEntries(settingFields.map((field) => [field.key, {
    value: field.secret ? "" : values[field.key],
    set: Boolean(values[field.key]),
    source: sources[field.key],
  }]));
}

// null veya boş değer paneldeki kaydı siler; sunucu ayarı ya da varsayılan geri gelir.
export async function saveSettings(changes: Record<string, string | null>, userId: string) {
  for (const [key, value] of Object.entries(changes)) {
    const field = settingFields.find((item) => item.key === key);
    if (!field) continue;
    if (!value) {
      await query("DELETE FROM site_settings WHERE key = $1", [key]);
    } else {
      await query(
        `INSERT INTO site_settings (key, value, updated_by) VALUES ($1, $2, $3)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
        [key, field.secret ? encrypt(value) : value, userId],
      );
    }
  }
  store.settingsCache = undefined;
}
