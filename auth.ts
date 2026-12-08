import NextAuth, { CredentialsSignin } from "next-auth";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import Credentials from "next-auth/providers/credentials";
import { credentialStamp, findOrCreateOAuthAccount, verifyLocalAccount } from "@/lib/credentials";
import { recordDailyMetric } from "@/lib/analytics";
import { clearRateLimit, clientIp, consumeRateLimit } from "@/lib/rate-limit";

class RateLimitedSignin extends CredentialsSignin {
  code = "RateLimited";
}

const googleConfigured = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
const microsoftConfigured = Boolean(
  process.env.AUTH_MICROSOFT_ENTRA_ID_ID && process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
);

export const authSetup = {
  secretConfigured: Boolean(process.env.AUTH_SECRET),
  googleConfigured,
  microsoftConfigured,
};

const providers = [
  ...(googleConfigured ? [Google] : []),
  ...(microsoftConfigured
    ? [
        MicrosoftEntraID({
          issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
        }),
      ]
    : []),
  Credentials({
    id: "credentials",
    name: "E-posta ve parola",
    credentials: {
      email: { label: "E-posta", type: "email" },
      password: { label: "Parola", type: "password" },
    },
    async authorize(credentials, request) {
      if (typeof credentials.email !== "string" || typeof credentials.password !== "string") return null;
      // Sınır burada: hem giriş formu hem de doğrudan callback istekleri bu yoldan geçer.
      const email = credentials.email.trim().toLowerCase();
      if (email.length > 254 || credentials.password.length > 128) return null;
      // IP başına 15 dakikada 50, aynı IP ve hesap için 10 deneme. Hesap genelindeki üst sınır
      // yüksek tutulur; tek bir kişi başkasının hesabını kilitleyemesin.
      const ip = clientIp(request);
      const pairKey = `login:${email}:${ip}`;
      const accountKey = `login:${email}`;
      const allowed = (await consumeRateLimit(`login-ip:${ip}`, 50, 15))
        && (await consumeRateLimit(pairKey, 10, 15))
        && (await consumeRateLimit(accountKey, 100, 60));
      if (!allowed) throw new RateLimitedSignin();
      const account = await verifyLocalAccount(credentials.email, credentials.password);
      if (!account) return null;
      await clearRateLimit(pairKey);
      await clearRateLimit(accountKey);
      return { id: account.id, name: account.name, email: account.email, role: account.role, stamp: credentialStamp(account.passwordHash) };
    },
  }),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  pages: { signIn: "/giris" },
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user, account, profile }) {
      // Google ve Microsoft Auth.js'te "oidc" tipindedir.
      if (!account || (account.type !== "oauth" && account.type !== "oidc")) return true;
      if (!user.email) return false;
      // Yeni hesap yalnızca sağlayıcının doğruladığını belirttiği e-postayla açılır.
      const providerVerified = account.provider === "google" && (profile as { email_verified?: unknown } | undefined)?.email_verified === true;
      const linkedUser = await findOrCreateOAuthAccount({
        provider: account.provider,
        providerAccountId: account.providerAccountId,
        email: user.email,
        name: user.name ?? user.email,
        emailVerified: providerVerified,
      });
      if (!linkedUser) return "/giris?error=OAuthAccountNotLinked";
      user.id = linkedUser.id;
      user.role = linkedUser.role;
      user.stamp = credentialStamp(linkedUser.password_hash);
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
        token.stamp = user.stamp;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub && token.role) {
        session.user.id = token.sub;
        session.user.role = token.role;
        session.user.stamp = token.stamp;
      }
      return session;
    },
  },
  events: {
    async signIn() {
      try {
        await recordDailyMetric("sign_ins");
      } catch (error) {
        console.error("Daily sign-in metric could not be recorded", error instanceof Error ? error.message : "Unknown error");
      }
    },
  },
});
