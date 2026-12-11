// Admin panelinden düzenlenebilen ayarların listesi. Sayfa ve doğrulama bu listeden üretilir.
// Değer sırası: panelde kaydedilen > sunucudaki ortam değişkeni (env) > varsayılan (fallback).

export type SettingField = {
  key: string;
  label: string;
  env?: string;
  fallback?: string;
  secret?: boolean;
  multiline?: boolean;
  max?: number;
  hint?: string;
};

export type SettingGroup = {
  id: string;
  title: string;
  description: string;
  test?: "sms" | "email";
  fields: SettingField[];
};

export const settingGroups: SettingGroup[] = [
  {
    id: "business",
    title: "İşletme bilgileri",
    description: "Ana sayfada, aydınlatma metninde ve destek kutusunda görünür. Boş alanlar gösterilmez.",
    fields: [
      { key: "business_name", label: "İşletme adı (unvan)", env: "NEXT_PUBLIC_OPERATOR_NAME" },
      { key: "business_phone", label: "Telefon", env: "NEXT_PUBLIC_CONTACT_PHONE", max: 30 },
      { key: "business_email", label: "E-posta", env: "NEXT_PUBLIC_OPERATOR_EMAIL", max: 254 },
      { key: "business_address", label: "Adres", env: "NEXT_PUBLIC_OPERATOR_ADDRESS", multiline: true },
    ],
  },
  {
    id: "home",
    title: "Ana sayfa yazıları",
    description: "Ziyaretçilerin gördüğü yazılar. Bir alanı boş bırakırsan varsayılan yazı gelir.",
    fields: [
      { key: "home_eyebrow", label: "Üst küçük yazı", fallback: "Telefon tamirinde yeni bir kolaylık", max: 80 },
      { key: "home_title", label: "Büyük başlık, ilk satır", fallback: "Telefonun bozuldu.", max: 60 },
      { key: "home_title_accent", label: "Büyük başlık, renkli satır", fallback: "Çözümü yakınında.", max: 60 },
      { key: "home_description", label: "Açıklama", multiline: true, fallback: "İhtiyacına uygun telefon tamircisini bulalım. Talebin ekibimiz tarafından incelensin, uygun ustalar arasından sana özel yönlendirme yapılsın." },
      { key: "home_service1_title", label: "1. hizmet adı", fallback: "Ekran değişimi", max: 40 },
      { key: "home_service1_detail", label: "1. hizmet açıklaması", fallback: "Kırık ve görüntü sorunları", max: 80 },
      { key: "home_service2_title", label: "2. hizmet adı", fallback: "Pil değişimi", max: 40 },
      { key: "home_service2_detail", label: "2. hizmet açıklaması", fallback: "Hızlı tükenen piller", max: 80 },
      { key: "home_service3_title", label: "3. hizmet adı", fallback: "Şarj ve bağlantı", max: 40 },
      { key: "home_service3_detail", label: "3. hizmet açıklaması", fallback: "Soket, ses ve bağlantı", max: 80 },
      { key: "home_cta_title", label: "Alt çağrı başlığı", fallback: "Telefonun için ilk adımı at.", max: 80 },
      { key: "home_cta_text", label: "Alt çağrı yazısı", fallback: "Talebini oluştur, gerisini birlikte takip edelim.", max: 160 },
      { key: "home_footer", label: "En alttaki slogan", fallback: "Telefon tamirinde kolay ve şeffaf bir deneyim.", max: 120 },
    ],
  },
  {
    id: "seo",
    title: "Google'da görünüm",
    description: "Arama sonuçlarında ve paylaşılan bağlantıda çıkan başlık ve açıklama.",
    fields: [
      { key: "seo_title", label: "Sayfa başlığı", fallback: "AloJetCep | Telefon tamirinde kolaylık", max: 70 },
      { key: "seo_description", label: "Sayfa açıklaması", multiline: true, fallback: "Telefon arızan için sana yakın ustalara kontrollü yönlendirme ve şeffaf tamir süreci.", max: 200 },
    ],
  },
  {
    id: "sms",
    title: "SMS (Netgsm)",
    description: "Üç alan da doluysa müşterilere SMS gider.",
    test: "sms",
    fields: [
      { key: "netgsm_usercode", label: "API kullanıcı adı", env: "NETGSM_USERCODE", max: 60 },
      { key: "netgsm_password", label: "API parolası", env: "NETGSM_PASSWORD", secret: true },
      { key: "netgsm_header", label: "Gönderici başlığı", env: "NETGSM_HEADER", max: 20 },
    ],
  },
  {
    id: "email",
    title: "E-posta (Resend)",
    description: "İki alan da doluysa e-posta gider ve yeni üyelerden e-posta doğrulaması istenir.",
    test: "email",
    fields: [
      { key: "resend_api_key", label: "API anahtarı", env: "RESEND_API_KEY", secret: true },
      { key: "mail_from", label: "Gönderen adresi", env: "MAIL_FROM", max: 254, hint: "Örnek: AloJetCep <bildirim@ogrenhub.com>" },
    ],
  },
  {
    id: "google",
    title: "Google ile giriş",
    description: "İki alan da doluysa giriş sayfasında Google düğmesi çalışır.",
    fields: [
      { key: "google_client_id", label: "Client ID", env: "AUTH_GOOGLE_ID" },
      { key: "google_client_secret", label: "Client secret", env: "AUTH_GOOGLE_SECRET", secret: true },
    ],
  },
  {
    id: "microsoft",
    title: "Microsoft ile giriş",
    description: "ID ve secret doluysa giriş sayfasında Microsoft düğmesi çalışır.",
    fields: [
      { key: "microsoft_client_id", label: "Application (client) ID", env: "AUTH_MICROSOFT_ENTRA_ID_ID" },
      { key: "microsoft_client_secret", label: "Client secret", env: "AUTH_MICROSOFT_ENTRA_ID_SECRET", secret: true },
      { key: "microsoft_issuer", label: "Issuer adresi", env: "AUTH_MICROSOFT_ENTRA_ID_ISSUER" },
    ],
  },
];

export const settingFields = settingGroups.flatMap((group) => group.fields);

export type SettingValues = Record<string, string>;
