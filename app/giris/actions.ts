"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";
import { checkLocalLogin } from "@/lib/credentials";

export type CredentialsSignInResult =
  | { ok: true; redirectTo: string }
  | { ok: false; error: string };

export async function signInWithCredentials(input: {
  email: string;
  password: string;
  redirectTo: string;
}): Promise<CredentialsSignInResult> {
  const redirectTo = input.redirectTo.startsWith("/") && !input.redirectTo.startsWith("//")
    ? input.redirectTo
    : "/panel";
  const email = input.email.trim().toLowerCase();

  try {
    const destination = await signIn("credentials", {
      email: input.email,
      password: input.password,
      redirectTo,
      redirect: false,
    });
    const destinationUrl = new URL(typeof destination === "string" ? destination : redirectTo, "https://auth.invalid");
    const authError = destinationUrl.searchParams.get("error");
    if (authError) return { ok: false, error: await explainFailure(email, input.password, authError) };
    return { ok: true, redirectTo: typeof destination === "string" ? destination : redirectTo };
  } catch (error) {
    // Sınır aşıldıysa parolayı explainFailure ile yeniden denetlemeden dön.
    if (error instanceof CredentialsSignin && error.code === "RateLimited") return { ok: false, error: "RateLimited" };
    if (error instanceof CredentialsSignin && error.code === "WrongHost") return { ok: false, error: "WrongHost" };
    if (error instanceof AuthError) return { ok: false, error: await explainFailure(email, input.password, error.type) };
    throw error;
  }
}

// Doğru parolayla girilmiş ama e-postası doğrulanmamış hesabı ayrı bir mesajla belirtir.
async function explainFailure(email: string, password: string, authError: string) {
  if (authError !== "CredentialsSignin") return authError;
  const check = await checkLocalLogin(email, password);
  if (check.status === "pending") return "ApplicationPending";
  return check.status === "unverified" ? "EmailNotVerified" : authError;
}
