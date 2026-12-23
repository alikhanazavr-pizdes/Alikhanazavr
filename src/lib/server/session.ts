import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { localSignIn, localStore } from "../backend/local";
import { supabaseStore } from "../backend/supabase";
import { AppError, type UserStore } from "../backend/types";
import { env, isLocal } from "./env";

const LOCAL_COOKIE = "kino_local_user";
/** A job may run for several minutes, so its token has to outlive it. */
const JOB_TOKEN_MS = 15 * 60 * 1000;

/** Only for route handlers: they are allowed to store refreshed session cookies. */
async function supabase(): Promise<SupabaseClient> {
  const jar = await cookies();
  const { supabaseUrl, supabaseKey } = env();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => items.forEach(({ name, value, options }) => jar.set(name, value, options)),
    },
  });
}

export async function getStore(): Promise<UserStore | null> {
  if (isLocal()) return localStore((await cookies()).get(LOCAL_COOKIE)?.value);
  const client = await supabase();
  const { data } = await client.auth.getUser();
  if (!data.user) return null;
  return supabaseStore(client, { id: data.user.id, email: data.user.email ?? "" }, env().jobSecret);
}

export async function requireStore(): Promise<UserStore> {
  const store = await getStore();
  if (!store) throw new AppError("unauthorized");
  return store;
}

/** The service key stays inside Supabase: its own function creates the account. */
async function createAccount(email: string, password: string): Promise<void> {
  const { supabaseUrl, supabaseKey, jobSecret } = env();
  const response = await fetch(`${supabaseUrl}/functions/v1/signup`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: supabaseKey, "x-job-secret": jobSecret },
    body: JSON.stringify({ email, password }),
  });
  if (response.ok) return;
  const { error } = (await response.json().catch(() => ({}))) as { error?: string };
  const known = (["user_exists", "bad_login", "too_many_requests"] as const).find((c) => c === error);
  throw new AppError(known ?? "server");
}

export async function signIn(email: string, password: string, isNew: boolean): Promise<void> {
  if (isLocal()) {
    (await cookies()).set(LOCAL_COOKIE, localSignIn(email), { httpOnly: true, sameSite: "lax", path: "/" });
    return;
  }
  if (isNew) await createAccount(email, password);
  const { data, error } = await (await supabase()).auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) throw new AppError("too_many_requests");
    if (error.status && error.status < 500) throw new AppError("bad_login");
    throw new AppError("server");
  }
  if (!data.session) throw new AppError("server");
}

export async function signOut(): Promise<void> {
  if (isLocal()) (await cookies()).delete(LOCAL_COOKIE);
  else await (await supabase()).auth.signOut({ scope: "local" });
}

/** An access token that stays valid for the whole background job. */
export async function jobToken(): Promise<string> {
  const client = await supabase();
  let { session } = (await client.auth.getSession()).data;
  if (session && (session.expires_at ?? 0) * 1000 < Date.now() + JOB_TOKEN_MS) {
    session = (await client.auth.refreshSession()).data.session;
  }
  if (!session) throw new AppError("unauthorized");
  return session.access_token;
}
