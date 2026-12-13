import type { NextRequest } from "next/server";

// CSRF koruması: veri değiştiren API istekleri yalnızca aynı adresten gelebilir. SameSite=Lax çerezi
// kardeş alt alanlardan gelen istekleri engellemez. Tarayıcılar bu isteklerde Origin başlığını her zaman
// gönderir; başlık yoksa istek tarayıcıdan gelmiyordur. Auth.js kendi CSRF denetimini yapar.
export const config = { matcher: "/api/((?!auth/).*)" };

export function proxy(request: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  if (origin === null) return;
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() ?? request.headers.get("host");
  if (URL.canParse(origin) && new URL(origin).host === host) return;
  return Response.json({ error: "İstek doğrulanamadı." }, { status: 403 });
}
